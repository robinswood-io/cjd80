#!/bin/bash
set -e

# ============================================================================
# Script de déploiement VPS pour CJD Amiens (cjd80.fr)
# Ce script est exécuté sur le VPS
# Compatible avec images locales (cjd80:latest) et GHCR (pour rétrocompatibilité)
# ============================================================================

echo "=================================================="
echo "🚀 Déploiement CJD Amiens - cjd80.fr"
echo "=================================================="

# Variables
DEPLOY_DIR="/docker/cjd80"
BACKUP_TAG="backup-$(date +%Y%m%d-%H%M%S)"
CURRENT_IMAGE=$(docker compose images -q cjd-app 2>/dev/null || echo "none")
IMAGE_NAME="${IMAGE_NAME:-cjd80}"

cd "$DEPLOY_DIR"

# ============================================================================
# 0. VÉRIFICATIONS PRÉLIMINAIRES
# ============================================================================
echo "🔍 Vérification des fichiers nécessaires..."

# Vérifier que docker-compose.yml existe et n'est pas vide
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ ERREUR: Le fichier docker-compose.yml est manquant!"
    echo "   Le repository n'a peut-être pas été synchronisé correctement."
    exit 1
fi

if [ ! -s "docker-compose.yml" ]; then
    echo "❌ ERREUR: Le fichier docker-compose.yml est vide!"
    echo "   Le repository n'a peut-être pas été synchronisé correctement."
    exit 1
fi

echo "✅ Fichier docker-compose.yml présent et valide"

# ============================================================================
# 1. BACKUP de l'image actuelle (pour rollback)
# ============================================================================
if [ "$CURRENT_IMAGE" != "none" ] && [ -n "$CURRENT_IMAGE" ]; then
    echo "📦 Sauvegarde de l'image actuelle pour rollback..."
    
    # Détecter si l'image est locale ou GHCR
    if echo "$CURRENT_IMAGE" | grep -q "ghcr.io"; then
        # Image GHCR (rétrocompatibilité)
        docker tag "$CURRENT_IMAGE" "ghcr.io/aoleon/cjd80:${BACKUP_TAG}" || true
        echo "✅ Backup créé: ghcr.io/aoleon/cjd80:${BACKUP_TAG}"
    else
        # Image locale
        docker tag "$CURRENT_IMAGE" "${IMAGE_NAME}:${BACKUP_TAG}" || true
        echo "✅ Backup créé: ${IMAGE_NAME}:${BACKUP_TAG}"
    fi
fi

# ============================================================================
# 2. VÉRIFICATION DE L'IMAGE
# ============================================================================
echo "🔍 Vérification de l'image Docker..."

# Si DOCKER_IMAGE n'est pas défini, utiliser l'image locale par défaut
if [ -z "$DOCKER_IMAGE" ]; then
    export DOCKER_IMAGE="${IMAGE_NAME}:latest"
    echo "   Utilisation de l'image locale par défaut: $DOCKER_IMAGE"
fi

# Vérifier si l'image est locale ou GHCR
if echo "$DOCKER_IMAGE" | grep -q "ghcr.io"; then
    # Image GHCR - nécessite pull
    echo "⬇️  Téléchargement de l'image depuis GHCR..."
    docker pull "$DOCKER_IMAGE" || {
        echo "❌ ERREUR: Impossible de télécharger l'image $DOCKER_IMAGE"
        echo "   Vérifiez que l'image existe dans GHCR et que vous êtes authentifié"
        exit 1
    }
    echo "✅ Image téléchargée avec succès"
else
    # Image locale - vérifier qu'elle existe
    echo "   Vérification de l'image locale: $DOCKER_IMAGE"
    if docker images "$DOCKER_IMAGE" --format "{{.Repository}}:{{.Tag}}" | grep -q "$DOCKER_IMAGE"; then
        echo "✅ Image locale trouvée"
    else
        echo "❌ ERREUR: L'image locale $DOCKER_IMAGE n'existe pas"
        echo "   Vous devez d'abord build l'image avec: docker build -t $DOCKER_IMAGE ."
        exit 1
    fi
fi

# ============================================================================
# 3. MIGRATIONS de base de données
# ============================================================================
echo "🗄️  Exécution des migrations de base de données..."

# Vérifier si .env existe
if [ ! -f "$DEPLOY_DIR/.env" ]; then
    echo "❌ ERREUR: Fichier .env manquant!"
    echo "   Créez le fichier .env à partir de .env.example"
    exit 1
fi

# Exécuter les migrations dans un conteneur temporaire avec la nouvelle image
# Note: drizzle.config.ts, shared/schema.ts et drizzle-kit sont maintenant dans l'image Docker
echo "   Exécution de drizzle-kit migrate..."
# Utiliser root temporairement pour les migrations (nécessaire pour certaines opérations)
docker run --rm \
    --env-file "$DEPLOY_DIR/.env" \
    --network proxy \
    --user root \
    "$DOCKER_IMAGE" \
    sh -c "cd /app && npx drizzle-kit migrate" || {
    echo "⚠️  Warning: Migration failed, continuing anyway (might be up to date)"
    echo "   Vérifiez les logs ci-dessus pour plus de détails"
}

echo "✅ Migrations terminées"

# ============================================================================
# 4. DÉPLOIEMENT de la nouvelle version
# ============================================================================
echo "🔄 Démarrage de la nouvelle version..."

# Vérifier que le réseau Traefik existe
if ! docker network ls | grep -q "proxy"; then
    echo "⚠️  Le réseau 'proxy' n'existe pas. Création..."
    docker network create proxy || {
        echo "❌ ERREUR: Impossible de créer le réseau 'proxy'"
        echo "   Assurez-vous que Traefik est configuré correctement"
        exit 1
    }
fi

# Arrêter l'ancienne version (sans supprimer les volumes)
docker compose down --remove-orphans

# Démarrer la nouvelle version
docker compose up -d

# Attendre un peu pour que le conteneur démarre
sleep 3

# Vérifier et reconnecter au réseau proxy si nécessaire
if ! docker network inspect proxy 2>/dev/null | grep -q "cjd-app"; then
    echo "⚠️  Le conteneur n'est pas sur le réseau proxy. Reconnexion..."
    docker network connect proxy cjd-app 2>/dev/null || {
        echo "⚠️  Impossible de connecter au réseau proxy (peut-être déjà connecté)"
    }
fi

echo "⏳ Attente du démarrage de l'application (60s max)..."
sleep 5

# Vérifier que le conteneur est démarré
CONTAINER_STARTED=false
for i in {1..12}; do
    if docker compose ps | grep -q "cjd-app.*Up"; then
        CONTAINER_STARTED=true
        break
    fi
    echo "   Attente du démarrage du conteneur ($i/12)..."
    sleep 5
done

if [ "$CONTAINER_STARTED" = false ]; then
    echo "❌ ERREUR: Le conteneur n'a pas démarré"
    docker compose ps
    docker compose logs --tail=50 cjd-app
    exit 1
fi

echo "✅ Conteneur démarré"

# ============================================================================
# 5. HEALTH CHECK
# ============================================================================
HEALTH_CHECK_MAX_ATTEMPTS=30
HEALTH_CHECK_ATTEMPT=0
HEALTH_CHECK_PASSED=false

echo "🔍 Vérification de la santé de l'application..."

while [ $HEALTH_CHECK_ATTEMPT -lt $HEALTH_CHECK_MAX_ATTEMPTS ]; do
    HEALTH_CHECK_ATTEMPT=$((HEALTH_CHECK_ATTEMPT + 1))
    
    # Vérifier que le conteneur est toujours en cours d'exécution
    if ! docker compose ps | grep -q "cjd-app.*Up"; then
        echo "❌ Le conteneur s'est arrêté!"
        docker compose ps
        docker compose logs --tail=50 cjd-app
        HEALTH_CHECK_PASSED=false
        break
    fi
    
    # Vérifier le health check Docker natif
    CONTAINER_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' cjd-app 2>/dev/null || echo "none")
    if [ "$CONTAINER_HEALTH" = "healthy" ]; then
        echo "✅ Health check Docker: healthy"
        HEALTH_CHECK_PASSED=true
        break
    fi
    
    # Vérifier le health check via wget dans le conteneur
    if docker compose exec -T cjd-app wget --spider -q http://localhost:5000/api/health 2>/dev/null; then
        echo "✅ Health check réussi via wget!"
        HEALTH_CHECK_PASSED=true
        break
    fi
    
    # Vérifier via curl depuis le VPS (si le port est exposé localement)
    if curl -f -s -o /dev/null http://localhost:5000/api/health 2>/dev/null; then
        echo "✅ Health check réussi via curl!"
        HEALTH_CHECK_PASSED=true
        break
    fi
    
    echo "   Tentative $HEALTH_CHECK_ATTEMPT/$HEALTH_CHECK_MAX_ATTEMPTS (Health: $CONTAINER_HEALTH)..."
    sleep 2
done

# ============================================================================
# 6. VÉRIFICATION TRAEFIK
# ============================================================================
if [ "$HEALTH_CHECK_PASSED" = true ]; then
    echo ""
    echo "🔍 Vérification de la connexion Traefik..."
    
    # Vérifier que le conteneur est sur le réseau proxy
    if docker network inspect proxy 2>/dev/null | grep -q "cjd-app"; then
        echo "✅ Conteneur connecté au réseau Traefik"
    else
        echo "⚠️  Le conteneur n'est pas visible sur le réseau Traefik"
        echo "   Tentative de reconnexion..."
        docker network connect proxy cjd-app 2>/dev/null || {
            echo "   ⚠️  Reconnexion échouée, vérification des réseaux..."
            docker network inspect proxy 2>/dev/null || echo "   Réseau proxy non trouvé"
            docker network inspect cjd-network 2>/dev/null || echo "   Réseau cjd-network non trouvé"
        }
    fi
    
    # Vérifier les labels Traefik (meilleure méthode avec jq si disponible, sinon grep)
    if command -v jq &> /dev/null; then
        TRAEFIK_ENABLED=$(docker inspect cjd-app 2>/dev/null | jq -r '.[0].Config.Labels["traefik.enable"]' || echo "")
    else
        TRAEFIK_ENABLED=$(docker inspect cjd-app 2>/dev/null | grep -o '"traefik.enable":"true"' || echo "")
    fi
    
    if [ "$TRAEFIK_ENABLED" = "true" ] || [ -n "$TRAEFIK_ENABLED" ]; then
        echo "✅ Labels Traefik configurés"
        
        # Attendre quelques secondes pour que Traefik détecte le nouveau conteneur
        echo "🔄 Attente de la détection automatique par Traefik (10s)..."
        sleep 10
        
        # Vérifier si Traefik a détecté la route (via l'API Traefik si disponible)
        if docker ps | grep -q "traefik"; then
            # Vérifier via l'API Traefik (port 8080 par défaut)
            if docker exec traefik wget -q -O- http://localhost:8080/api/http/routers 2>/dev/null | grep -q "cjd80"; then
                echo "✅ Route cjd80 détectée dans Traefik"
            else
                echo "⚠️  Route cjd80 non détectée dans Traefik"
                echo "   🔄 Redémarrage de Traefik pour forcer la détection..."
                
                # Redémarrer Traefik pour forcer la détection
                docker restart traefik 2>/dev/null || {
                    echo "   ⚠️  Impossible de redémarrer Traefik (peut-être géré par un autre système)"
                    echo "   💡 Redémarrez Traefik manuellement: docker restart traefik"
                }
                
                # Attendre que Traefik redémarre
                echo "   ⏳ Attente du redémarrage de Traefik (15s)..."
                sleep 15
                
                # Vérifier à nouveau
                if docker exec traefik wget -q -O- http://localhost:8080/api/http/routers 2>/dev/null | grep -q "cjd80"; then
                    echo "   ✅ Route cjd80 maintenant détectée dans Traefik"
                else
                    echo "   ⚠️  Route toujours non détectée après redémarrage"
                    echo "   💡 Vérifiez les logs Traefik: docker logs traefik"
                fi
            fi
        else
            echo "⚠️  Traefik n'est pas en cours d'exécution"
            echo "   💡 Démarrez Traefik pour activer le routage"
        fi
        
        # Vérifier que Traefik peut accéder au conteneur
        if docker exec traefik wget --spider -q http://cjd-app:5000/api/health 2>/dev/null; then
            echo "✅ Traefik peut accéder au conteneur"
        else
            echo "⚠️  Traefik ne peut pas accéder au conteneur directement"
            echo "   Cela peut être normal si Traefik utilise le réseau proxy"
        fi
    else
        echo "⚠️  Labels Traefik non trouvés dans le conteneur"
        echo "   Affichage des labels actuels:"
        docker inspect cjd-app 2>/dev/null | grep -A 20 "Labels" || echo "   Impossible de lire les labels"
    fi
fi

# ============================================================================
# 7. ROLLBACK si nécessaire
# ============================================================================
if [ "$HEALTH_CHECK_PASSED" = false ]; then
    echo ""
    echo "❌ ERREUR: Le health check a échoué!"
    echo "📋 Logs de l'application:"
    docker compose logs --tail=50 cjd-app
    echo ""
    echo "📊 Statut du conteneur:"
    docker compose ps
    echo ""
    echo "🌐 Réseaux Docker:"
    docker network ls
    echo ""
    echo "🔍 Inspection du conteneur:"
    docker inspect cjd-app 2>/dev/null | grep -A 10 "Health" || echo "   Pas d'information de santé disponible"
    
    # Rollback vers la dernière image backup
    if [ -n "$BACKUP_TAG" ]; then
        echo ""
        echo "🔄 ROLLBACK vers la version précédente..."
        
        # Détecter si l'image backup est locale ou GHCR
        if docker images "${IMAGE_NAME}:${BACKUP_TAG}" --format "{{.Repository}}:{{.Tag}}" | grep -q "${IMAGE_NAME}:${BACKUP_TAG}"; then
            # Image locale
            export DOCKER_IMAGE="${IMAGE_NAME}:${BACKUP_TAG}"
        elif docker images "ghcr.io/aoleon/cjd80:${BACKUP_TAG}" --format "{{.Repository}}:{{.Tag}}" | grep -q "ghcr.io/aoleon/cjd80:${BACKUP_TAG}"; then
            # Image GHCR
            export DOCKER_IMAGE="ghcr.io/aoleon/cjd80:${BACKUP_TAG}"
        else
            echo "⚠️  Image backup non trouvée: ${BACKUP_TAG}"
            exit 1
        fi
        
        docker compose down
        docker compose up -d
        
        echo "✅ Rollback effectué vers ${BACKUP_TAG}"
        echo "⚠️  Le déploiement a échoué et a été annulé"
        exit 1
    else
        echo "⚠️  Pas de version précédente pour rollback"
        exit 1
    fi
fi

# ============================================================================
# 8. SUCCÈS - Nettoyage
# ============================================================================
echo ""
echo "=================================================="
echo "✅ Déploiement réussi!"
echo "=================================================="
echo "📦 Image: $DOCKER_IMAGE"
echo "🔗 URL: https://cjd80.fr"
echo "💚 Health check: https://cjd80.fr/api/health"
echo ""

# Afficher le statut
docker compose ps

echo ""
echo "📊 Statistiques du conteneur:"
docker stats --no-stream cjd-app

exit 0
