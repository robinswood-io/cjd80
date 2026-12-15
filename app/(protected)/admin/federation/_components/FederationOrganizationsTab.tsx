'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Building2, GitBranch, KeyRound, Network, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  formatDate,
  organizationTypes,
  slugify,
  type NewNetworkForm,
  type NewOrganizationForm,
  type NewRelationForm,
  type Organization,
  type OrganizationNetwork,
  type OrganizationRelation,
  type RotatedTokenInfo,
} from './federation-types';

interface FederationOrganizationsTabProps {
  networks: OrganizationNetwork[];
  organizations: Organization[];
  relations: OrganizationRelation[];
  newNetwork: NewNetworkForm;
  setNewNetwork: Dispatch<SetStateAction<NewNetworkForm>>;
  onCreateNetwork: () => void;
  isCreatingNetwork: boolean;
  newOrganization: NewOrganizationForm;
  setNewOrganization: Dispatch<SetStateAction<NewOrganizationForm>>;
  onCreateOrganization: () => void;
  isCreatingOrganization: boolean;
  newRelation: NewRelationForm;
  setNewRelation: Dispatch<SetStateAction<NewRelationForm>>;
  onCreateRelation: () => void;
  isCreatingRelation: boolean;
  rotatedTokenInfo: RotatedTokenInfo | null;
  relationTokenDrafts: Record<string, string>;
  setRelationTokenDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  onRotateRelationToken: (id: string) => void;
  isRotatingToken: boolean;
}

export function FederationOrganizationsTab({
  networks,
  organizations,
  relations,
  newNetwork,
  setNewNetwork,
  onCreateNetwork,
  isCreatingNetwork,
  newOrganization,
  setNewOrganization,
  onCreateOrganization,
  isCreatingOrganization,
  newRelation,
  setNewRelation,
  onCreateRelation,
  isCreatingRelation,
  rotatedTokenInfo,
  relationTokenDrafts,
  setRelationTokenDrafts,
  onRotateRelationToken,
  isRotatingToken,
}: FederationOrganizationsTabProps) {
  return (
    <TabsContent value="organizations" className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Network className="h-5 w-5" /> Réseau
            </CardTitle>
            <CardDescription>Ex: CJD, CJD Hauts-de-France, autre réseau futur.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="fed-net-name">Nom</Label>
              <Input
                id="fed-net-name"
                value={newNetwork.name}
                onChange={(e) =>
                  setNewNetwork({
                    ...newNetwork,
                    name: e.target.value,
                    slug: slugify(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-net-slug">Slug</Label>
              <Input
                id="fed-net-slug"
                value={newNetwork.slug}
                onChange={(e) => setNewNetwork({ ...newNetwork, slug: e.target.value })}
              />
            </div>
            <Textarea
              aria-label="Description du réseau"
              value={newNetwork.description}
              onChange={(e) => setNewNetwork({ ...newNetwork, description: e.target.value })}
              placeholder="Description"
            />
            <Button onClick={onCreateNetwork} disabled={isCreatingNetwork}>
              <Plus className="h-4 w-4 mr-2" /> Créer le réseau
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" /> Organisation
            </CardTitle>
            <CardDescription>
              Région, section, partenaire ou externe explicitement séparé.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="fed-org-name">Nom</Label>
                <Input
                  id="fed-org-name"
                  value={newOrganization.name}
                  onChange={(e) =>
                    setNewOrganization({
                      ...newOrganization,
                      name: e.target.value,
                      slug: slugify(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fed-org-slug">Slug</Label>
                <Input
                  id="fed-org-slug"
                  value={newOrganization.slug}
                  onChange={(e) =>
                    setNewOrganization({ ...newOrganization, slug: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="fed-org-type">Type</Label>
                <Select
                  value={newOrganization.type}
                  onValueChange={(value) => setNewOrganization({ ...newOrganization, type: value })}
                >
                  <SelectTrigger id="fed-org-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {organizationTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fed-org-network">Réseau</Label>
                <Select
                  value={newOrganization.networkId || 'none'}
                  onValueChange={(value) =>
                    setNewOrganization({
                      ...newOrganization,
                      networkId: value === 'none' ? '' : value,
                    })
                  }
                >
                  <SelectTrigger id="fed-org-network">
                    <SelectValue placeholder="Aucun" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun / externe</SelectItem>
                    {networks.map((network) => (
                      <SelectItem key={network.id} value={network.id}>
                        {network.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-org-parent">Organisation mère</Label>
              <Select
                value={newOrganization.parentOrganizationId || 'none'}
                onValueChange={(value) =>
                  setNewOrganization({
                    ...newOrganization,
                    parentOrganizationId: value === 'none' ? '' : value,
                  })
                }
              >
                <SelectTrigger id="fed-org-parent">
                  <SelectValue placeholder="Aucune" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Aucune</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input
              aria-label="Domaine"
              value={newOrganization.domain}
              onChange={(e) => setNewOrganization({ ...newOrganization, domain: e.target.value })}
              placeholder="domaine.fr"
            />
            <Input
              aria-label="URL d'instance"
              value={newOrganization.instanceUrl}
              onChange={(e) =>
                setNewOrganization({ ...newOrganization, instanceUrl: e.target.value })
              }
              placeholder="https://instance.fr"
            />
            <Button
              onClick={onCreateOrganization}
              disabled={isCreatingOrganization || !newOrganization.name.trim()}
            >
              <Plus className="h-4 w-4 mr-2" /> Créer l’organisation
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5" /> Lien mère-fille
            </CardTitle>
            <CardDescription>
              La région vers la section, ou un partenariat explicite.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="fed-rel-from">Organisation mère / source</Label>
              <Select
                value={newRelation.fromOrganizationId || 'none'}
                onValueChange={(value) =>
                  setNewRelation({
                    ...newRelation,
                    fromOrganizationId: value === 'none' ? '' : value,
                  })
                }
              >
                <SelectTrigger id="fed-rel-from">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sélectionner</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-rel-to">Organisation fille / cible</Label>
              <Select
                value={newRelation.toOrganizationId || 'none'}
                onValueChange={(value) =>
                  setNewRelation({
                    ...newRelation,
                    toOrganizationId: value === 'none' ? '' : value,
                  })
                }
              >
                <SelectTrigger id="fed-rel-to">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sélectionner</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-rel-token">Jeton inter-instance partagé</Label>
              <Input
                id="fed-rel-token"
                value={newRelation.federationToken}
                onChange={(e) =>
                  setNewRelation({ ...newRelation, federationToken: e.target.value })
                }
                placeholder="Jeton déjà partagé avec l’autre instance"
                type="password"
              />
              <p className="text-xs text-muted-foreground">
                Requis uniquement si les deux organisations vivent sur deux domaines / instances
                distincts. Le jeton est stocké chiffré et n’est jamais réaffiché ; vérifiez
                ensuite longueur/fingerprint.
              </p>
            </div>
            <Button
              onClick={onCreateRelation}
              disabled={
                isCreatingRelation ||
                !newRelation.fromOrganizationId ||
                !newRelation.toOrganizationId
              }
            >
              <GitBranch className="h-4 w-4 mr-2" /> Créer le lien
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Organisations connues</CardTitle>
          <CardDescription>
            Seules les organisations reliées explicitement peuvent partager des données.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organisation</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Réseau</TableHead>
                <TableHead>Parent</TableHead>
                <TableHead>Domaine</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {organizations.map((org) => (
                <TableRow key={org.id}>
                  <TableCell>
                    <div className="font-medium">{org.name}</div>
                    <div className="text-xs text-muted-foreground">{org.slug}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {organizationTypes.find((type) => type.value === org.type)?.label ?? org.type}
                    </Badge>
                  </TableCell>
                  <TableCell>{org.networkName ?? '—'}</TableCell>
                  <TableCell>{org.parentName ?? '—'}</TableCell>
                  <TableCell>{org.domain ?? org.instanceUrl ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Liens actifs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {relations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun lien explicite pour le moment.
              </p>
            ) : (
              relations.map((relation) => (
                <div
                  key={relation.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div>
                    <span className="font-medium">{relation.fromName}</span>
                    <span className="mx-2 text-muted-foreground">→</span>
                    <span className="font-medium">{relation.toName}</span>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline">{relation.relationType}</Badge>
                      <Badge variant={relation.hasFederationToken ? 'default' : 'outline'}>
                        {relation.hasFederationToken
                          ? 'Token entrant configuré'
                          : 'Sync locale seulement'}
                      </Badge>
                      <Badge variant={relation.hasOutboundFederationToken ? 'default' : 'outline'}>
                        {relation.hasOutboundFederationToken
                          ? 'Sortant chiffré/legacy OK'
                          : 'Sortant absent'}
                      </Badge>
                      {relation.syncStatus && (
                        <Badge variant="outline">Sync {relation.syncStatus}</Badge>
                      )}
                      {relation.federationTokenFingerprint && (
                        <Badge variant="outline">FP {relation.federationTokenFingerprint}</Badge>
                      )}
                      {relation.federationTokenRotatedAt && (
                        <span>Rotation {formatDate(relation.federationTokenRotatedAt)}</span>
                      )}
                      {relation.federationTokenEncryptedAt && (
                        <span>Vault {formatDate(relation.federationTokenEncryptedAt)}</span>
                      )}
                    </div>
                    {rotatedTokenInfo?.relationId === relation.id && (
                      <div className="mt-3 rounded-md border border-warning bg-warning-light p-3 text-sm text-warning-dark">
                        <div className="font-medium">
                          Rotation effectuée sans afficher le secret brut
                        </div>
                        <div>
                          Fingerprint :{' '}
                          <span className="font-mono">
                            {rotatedTokenInfo.fingerprint ?? '—'}
                          </span>
                        </div>
                        <div>Longueur : {rotatedTokenInfo.tokenLength ?? '—'} caractères</div>
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-[280px] flex-col items-end gap-2">
                    <div className="flex w-full gap-2">
                      <Input
                        className="font-mono"
                        type="password"
                        aria-label={`Nouveau jeton partagé pour ${relation.fromName ?? ''} vers ${relation.toName ?? ''}`}
                        placeholder="Nouveau jeton partagé"
                        value={relationTokenDrafts[relation.id] ?? ''}
                        onChange={(event) =>
                          setRelationTokenDrafts((current) => ({
                            ...current,
                            [relation.id]: event.target.value,
                          }))
                        }
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onRotateRelationToken(relation.id)}
                        disabled={
                          isRotatingToken || !(relationTokenDrafts[relation.id] ?? '').trim()
                        }
                      >
                        <KeyRound className="h-4 w-4 mr-1" /> Remplacer
                      </Button>
                    </div>
                    <p className="max-w-[360px] text-right text-xs text-muted-foreground">
                      Le jeton saisi est stocké chiffré et n’est jamais ré-affiché. Vérifiez
                      ensuite longueur/fingerprint sur les deux instances.
                    </p>
                    <Badge>{relation.syncEnabled === false ? 'Sync off' : 'Actif'}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
