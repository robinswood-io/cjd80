'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  defaultOptionsForType,
  optionQuestionTypes,
  optionValue,
  questionTypes,
  toQuestionType,
  type SurveyQuestion,
} from './forms-types';

interface FormQuestionCardProps {
  question: SurveyQuestion;
  index: number;
  totalQuestions: number;
  onUpdate: (index: number, patch: Partial<SurveyQuestion>) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (index: number) => void;
}

export function FormQuestionCard({
  question,
  index,
  totalQuestions,
  onUpdate,
  onMove,
  onRemove,
}: FormQuestionCardProps) {
  return (
    <Card className="overflow-hidden border-muted-foreground/20">
      <div className="flex flex-col gap-3 border-b bg-muted/20 p-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3 lg:min-w-[260px]">
          <Badge variant="outline" className="h-7 w-7 justify-center rounded-full p-0">
            {index + 1}
          </Badge>
          <Input
            aria-label={`Libellé de la question ${index + 1}`}
            value={question.label}
            onChange={(event) => onUpdate(index, { label: event.target.value })}
            placeholder="Libellé de la question"
            className="font-medium"
          />
        </div>
        <div className="grid flex-1 gap-3 sm:grid-cols-[190px_1fr_auto]">
          <Select
            value={question.type}
            onValueChange={(value) => {
              const nextType = toQuestionType(value);
              onUpdate(index, {
                type: nextType,
                options: optionQuestionTypes.has(nextType)
                  ? question.options.length > 0
                    ? question.options
                    : defaultOptionsForType(nextType)
                  : [],
              });
            }}
          >
            <SelectTrigger aria-label={`Type de la question ${index + 1}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {questionTypes.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center justify-between rounded-md border bg-background px-3 py-2">
            <div>
              <div className="text-sm font-medium">Obligatoire</div>
              <div className="text-xs text-muted-foreground">Bloque l’envoi si vide</div>
            </div>
            <Switch
              aria-label={`Question ${index + 1} obligatoire`}
              checked={question.required}
              onCheckedChange={(checked) => onUpdate(index, { required: checked })}
            />
          </div>
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              aria-label="Monter la question"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onMove(index, 1)}
              disabled={index === totalQuestions - 1}
              aria-label="Descendre la question"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onRemove(index)}
              aria-label="Supprimer la question"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <CardContent className="space-y-4 p-4">
        <div className="space-y-2">
          <Label htmlFor={`question-desc-${index}`}>Description / aide optionnelle</Label>
          <Textarea
            id={`question-desc-${index}`}
            value={question.description ?? ''}
            onChange={(event) => onUpdate(index, { description: event.target.value })}
            placeholder="Ex : précisez le format attendu ou donnez un exemple."
            className="min-h-20"
          />
        </div>
        {optionQuestionTypes.has(question.type) && (
          <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label>Options de réponse</Label>
                <p className="text-xs text-muted-foreground">
                  Chaque option garde une valeur technique stable pour les exports.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onUpdate(index, {
                    options: [
                      ...question.options,
                      {
                        label: `Option ${question.options.length + 1}`,
                        value: optionValue(`Option ${question.options.length + 1}`),
                      },
                    ],
                  })
                }
              >
                <Plus className="mr-2 h-3.5 w-3.5" /> Option
              </Button>
            </div>
            <div className="space-y-2">
              {(question.options ?? []).map((option, optionIndex) => (
                <div key={optionIndex} className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input
                    aria-label={`Option ${optionIndex + 1} de la question ${index + 1}`}
                    value={option.label}
                    onChange={(event) => {
                      const options = [...question.options];
                      options[optionIndex] = {
                        label: event.target.value,
                        value: option.value || optionValue(event.target.value),
                      };
                      onUpdate(index, { options });
                    }}
                    placeholder={`Option ${optionIndex + 1}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      onUpdate(index, {
                        options: question.options.filter((_, i) => i !== optionIndex),
                      })
                    }
                    aria-label="Supprimer l’option"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
