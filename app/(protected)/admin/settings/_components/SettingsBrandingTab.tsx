'use client';

import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { Loader2, RotateCcw, Save, Upload } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TabsContent } from '@/components/ui/tabs';
import type { BrandingColorsState } from './settings-types';

interface SettingsBrandingTabProps {
  logoPreview: string | null;
  logoFile: File | null;
  isUploadingLogo: boolean;
  onLogoChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onLogoUpload: () => Promise<void>;
  brandingColors: BrandingColorsState;
  setBrandingColors: Dispatch<SetStateAction<BrandingColorsState>>;
  onResetBranding: () => Promise<void>;
  onSaveBranding: () => Promise<void>;
  isResetting: boolean;
  isSaving: boolean;
}

interface ColorFieldConfig {
  key: keyof BrandingColorsState;
  label: string;
  placeholder: string;
}

const PRIMARY_COLOR_FIELDS: ColorFieldConfig[] = [
  { key: 'primary', label: 'Primaire', placeholder: '#00a844' },
  { key: 'secondary', label: 'Secondaire', placeholder: '#1a1a1a' },
  { key: 'accent', label: 'Accent', placeholder: '#2196f3' },
];

const STATUS_COLOR_FIELDS: ColorFieldConfig[] = [
  { key: 'success', label: 'Succès', placeholder: '#00c853' },
  { key: 'warning', label: 'Avertissement', placeholder: '#ffa726' },
  { key: 'error', label: 'Erreur', placeholder: '#f44336' },
  { key: 'info', label: 'Information', placeholder: '#2196f3' },
];

export function SettingsBrandingTab({
  logoPreview,
  logoFile,
  isUploadingLogo,
  onLogoChange,
  onLogoUpload,
  brandingColors,
  setBrandingColors,
  onResetBranding,
  onSaveBranding,
  isResetting,
  isSaving,
}: SettingsBrandingTabProps) {
  const renderColorField = ({ key, label, placeholder }: ColorFieldConfig) => (
    <div key={key} className="space-y-2">
      <Label htmlFor={`color-input-${key}`}>{label}</Label>
      <div className="flex gap-2">
        <Input
          type="color"
          aria-label={`Sélecteur couleur ${label}`}
          value={brandingColors[key]}
          onChange={(e) => setBrandingColors({ ...brandingColors, [key]: e.target.value })}
          className="w-12 h-10 p-1"
        />
        <Input
          id={`color-input-${key}`}
          value={brandingColors[key]}
          onChange={(e) => setBrandingColors({ ...brandingColors, [key]: e.target.value })}
          placeholder={placeholder}
          className="flex-1"
        />
      </div>
    </div>
  );

  return (
    <TabsContent value="branding" className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Logo</CardTitle>
          <CardDescription>Uploadez le logo de votre organisation</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {logoPreview && (
            <div className="flex justify-center p-4 bg-muted rounded-lg">
              <img src={logoPreview} alt="Logo preview" className="max-h-32 object-contain" />
            </div>
          )}
          <div className="flex items-center gap-4">
            <Input
              type="file"
              aria-label="Fichier logo"
              accept="image/*"
              onChange={onLogoChange}
              className="flex-1"
            />
            <Button
              onClick={() => void onLogoUpload()}
              disabled={!logoFile || isUploadingLogo}
            >
              {isUploadingLogo ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Upload...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Uploader
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Couleurs</CardTitle>
          <CardDescription>Personnalisez les couleurs de votre application</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h4 className="text-sm font-medium mb-4">Couleurs principales</h4>
            <div className="grid grid-cols-2 gap-4">
              {PRIMARY_COLOR_FIELDS.map(renderColorField)}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium mb-4">Couleurs d&apos;état</h4>
            <div className="grid grid-cols-2 gap-4">
              {STATUS_COLOR_FIELDS.map(renderColorField)}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={isResetting}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Réinitialiser
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Réinitialiser le branding?</AlertDialogTitle>
              <AlertDialogDescription>
                Cette action restaurera la configuration par défaut. Toutes vos personnalisations
                seront perdues.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => void onResetBranding()}>
                Réinitialiser
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Button onClick={() => void onSaveBranding()} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enregistrement...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Enregistrer
            </>
          )}
        </Button>
      </div>
    </TabsContent>
  );
}
