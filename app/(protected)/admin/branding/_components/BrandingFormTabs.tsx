'use client';

import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import Image from 'next/image';
import { Loader2, Palette, Upload, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import type { EditableBrandingConfig } from './branding-config-utils';

interface BrandingFormTabsProps {
  config: EditableBrandingConfig;
  setConfig: Dispatch<SetStateAction<EditableBrandingConfig>>;
  currentLogo: string | undefined;
  logoFile: File | null;
  logoPreview: string | null;
  isUploadingLogo: boolean;
  onLogoFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onLogoUpload: () => Promise<void>;
}

export function BrandingFormTabs({
  config,
  setConfig,
  currentLogo,
  logoFile,
  logoPreview,
  isUploadingLogo,
  onLogoFileChange,
  onLogoUpload,
}: BrandingFormTabsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5" />
          Configuration
        </CardTitle>
        <CardDescription>Modifiez les informations et couleurs principales.</CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible defaultValue="app">
          <AccordionItem value="app">
            <AccordionTrigger data-testid="accordion-trigger-app">Application</AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="branding-app-name">Nom de l&apos;application</Label>
                <Input
                  id="branding-app-name"
                  data-testid="input-app-name"
                  value={config.app.name}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      app: { ...prev.app, name: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-app-short-name">Nom court</Label>
                <Input
                  id="branding-app-short-name"
                  data-testid="input-app-short-name"
                  value={config.app.shortName}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      app: { ...prev.app, shortName: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-app-description">Description</Label>
                <Input
                  id="branding-app-description"
                  data-testid="input-app-description"
                  value={config.app.description}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      app: { ...prev.app, description: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-app-idea-box-name">Nom boîte à idées</Label>
                <Input
                  id="branding-app-idea-box-name"
                  data-testid="input-app-idea-box-name"
                  value={config.app.ideaBoxName}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      app: { ...prev.app, ideaBoxName: event.target.value },
                    }))
                  }
                />
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="organization">
            <AccordionTrigger data-testid="accordion-trigger-organization">
              Organisation
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="branding-org-name">Nom de l&apos;organisation</Label>
                <Input
                  id="branding-org-name"
                  data-testid="input-org-name"
                  value={config.organization.name}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      organization: { ...prev.organization, name: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-org-full-name">Nom complet</Label>
                <Input
                  id="branding-org-full-name"
                  data-testid="input-org-full-name"
                  value={config.organization.fullName}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      organization: { ...prev.organization, fullName: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-org-tagline">Baseline</Label>
                <Input
                  id="branding-org-tagline"
                  data-testid="input-org-tagline"
                  value={config.organization.tagline}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      organization: { ...prev.organization, tagline: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-org-url">Site web</Label>
                <Input
                  id="branding-org-url"
                  data-testid="input-org-url"
                  value={config.organization.url}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      organization: { ...prev.organization, url: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-org-email">Email</Label>
                <Input
                  id="branding-org-email"
                  data-testid="input-org-email"
                  value={config.organization.email}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      organization: { ...prev.organization, email: event.target.value },
                    }))
                  }
                />
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="appearance">
            <AccordionTrigger data-testid="accordion-trigger-appearance">Apparence</AccordionTrigger>
            <AccordionContent className="space-y-6">
              <div className="space-y-3 pb-4 border-b">
                <Label htmlFor="branding-logo-file" className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Logo de l&apos;application
                </Label>

                {currentLogo && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Logo actuel:</p>
                    <div className="flex items-center gap-4 p-3 border rounded-lg bg-muted/50">
                      <Image
                        src={currentLogo}
                        alt="Logo actuel"
                        width={80}
                        height={80}
                        className="object-contain"
                      />
                      <div className="text-xs text-muted-foreground">{currentLogo}</div>
                    </div>
                  </div>
                )}

                {logoPreview && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Prévisualisation:</p>
                    <div className="flex items-center gap-4 p-3 border rounded-lg bg-primary/5">
                      <Image
                        src={logoPreview}
                        alt="Prévisualisation"
                        width={80}
                        height={80}
                        className="object-contain"
                      />
                      <div className="text-xs text-muted-foreground">{logoFile?.name}</div>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Input
                    id="branding-logo-file"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                    onChange={onLogoFileChange}
                    className="flex-1"
                    data-testid="input-logo-file"
                  />
                  <Button
                    onClick={() => void onLogoUpload()}
                    disabled={!logoFile || isUploadingLogo}
                    aria-label="Uploader le logo"
                    data-testid="button-upload-logo"
                  >
                    {isUploadingLogo ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Formats acceptés: PNG, JPG, SVG, WebP. Taille max: 5MB
                </p>
              </div>

              <div className="flex items-center justify-between space-x-4 pb-4 border-b">
                <div className="space-y-0.5">
                  <Label htmlFor="show-logo" className="text-sm font-medium">
                    Afficher le logo
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Afficher ou masquer le logo dans l&apos;en-tête de l&apos;application
                  </p>
                </div>
                <Switch
                  id="show-logo"
                  checked={config.app.showLogo}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      app: { ...prev.app, showLogo: checked },
                    }))
                  }
                  data-testid="switch-show-logo"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="branding-color-primary">Couleur primaire</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-color-primary"
                    data-testid="input-color-primary"
                    value={config.colors.primary}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primary: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Couleur primaire"
                    data-testid="input-color-primary-picker"
                    value={config.colors.primary}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primary: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-color-primary-dark">Primaire sombre</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-color-primary-dark"
                    data-testid="input-color-primary-dark"
                    value={config.colors.primaryDark}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primaryDark: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Primaire sombre"
                    data-testid="input-color-primary-dark-picker"
                    value={config.colors.primaryDark}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primaryDark: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-color-primary-light">Primaire claire</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-color-primary-light"
                    data-testid="input-color-primary-light"
                    value={config.colors.primaryLight}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primaryLight: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Primaire claire"
                    data-testid="input-color-primary-light-picker"
                    value={config.colors.primaryLight}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, primaryLight: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-color-secondary">Couleur secondaire</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-color-secondary"
                    data-testid="input-color-secondary"
                    value={config.colors.secondary}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, secondary: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Couleur secondaire"
                    data-testid="input-color-secondary-picker"
                    value={config.colors.secondary}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        colors: { ...prev.colors, secondary: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="pwa" data-testid="accordion-pwa">
            <AccordionTrigger data-testid="accordion-trigger-pwa">PWA</AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="branding-pwa-theme-color">Couleur du thème</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-pwa-theme-color"
                    data-testid="input-pwa-theme-color"
                    value={config.pwa.themeColor}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        pwa: { ...prev.pwa, themeColor: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Couleur du thème"
                    data-testid="input-pwa-theme-color-picker"
                    value={config.pwa.themeColor}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        pwa: { ...prev.pwa, themeColor: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-pwa-bg-color">Couleur de fond</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="branding-pwa-bg-color"
                    data-testid="input-pwa-bg-color"
                    value={config.pwa.backgroundColor}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        pwa: { ...prev.pwa, backgroundColor: event.target.value },
                      }))
                    }
                  />
                  <Input
                    type="color"
                    aria-label="Couleur de fond"
                    data-testid="input-pwa-bg-color-picker"
                    value={config.pwa.backgroundColor}
                    onChange={(event) =>
                      setConfig((prev) => ({
                        ...prev,
                        pwa: { ...prev.pwa, backgroundColor: event.target.value },
                      }))
                    }
                    className="w-14 h-10 p-1"
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="links" data-testid="accordion-links">
            <AccordionTrigger data-testid="accordion-trigger-links">Liens</AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="branding-link-website">Site principal</Label>
                <Input
                  id="branding-link-website"
                  value={config.links.website}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      links: { ...prev.links, website: event.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branding-link-support">Support</Label>
                <Input
                  id="branding-link-support"
                  value={config.links.support}
                  onChange={(event) =>
                    setConfig((prev) => ({
                      ...prev,
                      links: { ...prev.links, support: event.target.value },
                    }))
                  }
                />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}
