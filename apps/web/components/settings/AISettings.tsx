"use client";

import React from "react";
import { TagsEditor } from "@/components/dashboard/bookmarks/TagsEditor";
import {
  ActionButton,
  ActionButtonWithTooltip,
} from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { allowanceWaitReason } from "@karakeep/shared/swipe/allowanceWaitReason";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
  useFormErrors,
} from "@/components/ui/form";
import { FullPageSpinner } from "@/components/ui/full-page-spinner";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { Switch } from "@/components/ui/switch";
import { useClientConfig } from "@/lib/clientConfig";
import { useTranslation } from "@/lib/i18n/client";
import { useUserSettings } from "@/lib/userSettings";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ScrollText, Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import type { ZBookmarkTags } from "@karakeep/shared/types/tags";
import { useDebounce } from "@karakeep/shared-react/hooks/use-debounce";
import { useUpdateUserSettings } from "@karakeep/shared-react/hooks/users";
import { useTRPC } from "@karakeep/shared-react/trpc";
import {
  buildImagePrompt,
  buildSummaryPromptUntruncated,
  buildTextPromptUntruncated,
} from "@karakeep/shared/prompts";
import {
  zNewPromptSchema,
  ZPrompt,
  zUpdatePromptSchema,
} from "@karakeep/shared/types/prompts";
import { zUpdateUserSettingsSchema } from "@karakeep/shared/types/users";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { SaveBar } from "./SaveBar";
import { SavedHint, useAutosavedSettings, useSavedField } from "./SavedHint";
import {
  SettingsPage,
  SettingsRow,
  SettingsRows,
  SettingsSection,
} from "./SettingsPage";

export function AIPreferences() {
  const { t } = useTranslation();
  const clientConfig = useClientConfig();
  const settings = useUserSettings();
  const { savedField, failedField, markSaved, markFailed } =
    useSavedField<"preferences">();

  const { mutate: updateSettings, isPending } = useUpdateUserSettings({
    onSuccess: () => {
      markSaved("preferences");
    },
    onError: () => {
      markFailed("preferences");
    },
  });

  const form = useForm<z.infer<typeof zUpdateUserSettingsSchema>>({
    resolver: zodResolver(zUpdateUserSettingsSchema, useFormErrors()),
    values: settings
      ? {
          // Clearing the input sets null, which must not count as a change.
          inferredTagLang: settings.inferredTagLang ?? null,
          autoTaggingEnabled: settings.autoTaggingEnabled,
          autoSummarizationEnabled: settings.autoSummarizationEnabled,
        }
      : undefined,
  });

  const showAutoTagging = clientConfig.inference.enableAutoTagging;
  const showAutoSummarization = clientConfig.inference.enableAutoSummarization;

  const onSubmit = (data: z.infer<typeof zUpdateUserSettingsSchema>) => {
    updateSettings(data, {
      onSuccess: () => {
        // The controls stay editable while saving, so keep any change made since.
        const current = form.getValues();
        form.reset(data);
        for (const key of Object.keys(data) as (keyof typeof data)[]) {
          if (current[key] !== data[key]) {
            form.setValue(key, current[key], { shouldDirty: true });
          }
        }
      },
    });
  };

  return (
    <SettingsSection
      title={t("settings.ai.preferences_title")}
      action={
        <SavedHint
          show={
            savedField === "preferences" &&
            Object.keys(form.formState.errors).length === 0
          }
          failed={failedField === "preferences"}
        />
      }
    >
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <SettingsRows>
          <Controller
            name="inferredTagLang"
            control={form.control}
            render={({ field, fieldState }) => (
              <SettingsRow
                label={
                  <FieldLabel htmlFor="inferredTagLang">
                    {t("settings.ai.inference_language")}
                  </FieldLabel>
                }
                description={t("settings.ai.inference_language_description")}
              >
                <Input
                  {...field}
                  id="inferredTagLang"
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value.length > 0 ? e.target.value : null,
                    )
                  }
                  aria-invalid={fieldState.invalid}
                  placeholder={`Default (${clientConfig.inference.inferredTagLang})`}
                  type="text"
                />
                {fieldState.invalid && (
                  <FieldError className="mt-2" errors={[fieldState.error]} />
                )}
              </SettingsRow>
            )}
          />

          {showAutoTagging && (
            <Controller
              name="autoTaggingEnabled"
              control={form.control}
              render={({ field, fieldState }) => (
                <SettingsRow
                  inline
                  label={
                    <FieldLabel htmlFor="autoTaggingEnabled">
                      {t("settings.ai.auto_tagging")}
                    </FieldLabel>
                  }
                  description={t("settings.ai.auto_tagging_description")}
                >
                  <Switch
                    id="autoTaggingEnabled"
                    name={field.name}
                    checked={field.value ?? true}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                  />
                </SettingsRow>
              )}
            />
          )}

          {showAutoSummarization && (
            <Controller
              name="autoSummarizationEnabled"
              control={form.control}
              render={({ field, fieldState }) => (
                <SettingsRow
                  inline
                  label={
                    <FieldLabel htmlFor="autoSummarizationEnabled">
                      {t("settings.ai.auto_summarization")}
                    </FieldLabel>
                  }
                  description={t("settings.ai.auto_summarization_description")}
                >
                  <Switch
                    id="autoSummarizationEnabled"
                    name={field.name}
                    checked={field.value ?? true}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                  />
                </SettingsRow>
              )}
            />
          )}
        </SettingsRows>

        {form.formState.isDirty && (
          <SaveBar
            saving={isPending}
            saveLabel={t("bookmark_editor.save_changes")}
            onDiscard={() => form.reset()}
          />
        )}
      </form>
    </SettingsSection>
  );
}

export function TagStyleSelector() {
  const { t } = useTranslation();
  const settings = useUserSettings();

  const {
    savedField,
    failedField,
    save: saveTagStyle,
  } = useAutosavedSettings<"tagStyle">();

  const tagStyleOptions = [
    {
      value: "lowercase-hyphens",
      label: t("settings.ai.lowercase_hyphens"),
      examples: ["machine-learning", "web-development"],
    },
    {
      value: "lowercase-spaces",
      label: t("settings.ai.lowercase_spaces"),
      examples: ["machine learning", "web development"],
    },
    {
      value: "lowercase-underscores",
      label: t("settings.ai.lowercase_underscores"),
      examples: ["machine_learning", "web_development"],
    },
    {
      value: "titlecase-spaces",
      label: t("settings.ai.titlecase_spaces"),
      examples: ["Machine Learning", "Web Development"],
    },
    {
      value: "titlecase-hyphens",
      label: t("settings.ai.titlecase_hyphens"),
      examples: ["Machine-Learning", "Web-Development"],
    },
    {
      value: "camelCase",
      label: t("settings.ai.camelCase"),
      examples: ["machineLearning", "webDevelopment"],
    },
    {
      value: "as-generated",
      label: t("settings.ai.no_preference"),
      examples: ["Machine Learning", "web development", "AI_generated"],
    },
  ] as const;

  const selectedStyle = settings?.tagStyle ?? "as-generated";

  return (
    <SettingsSection
      title={t("settings.ai.tag_style")}
      description={t("settings.ai.tag_style_description")}
      action={
        <SavedHint
          show={savedField === "tagStyle"}
          failed={failedField === "tagStyle"}
        />
      }
    >
      <RadioGroup
        value={selectedStyle}
        onValueChange={(value) => {
          saveTagStyle("tagStyle", {
            tagStyle: value as typeof selectedStyle,
          });
        }}
        className="grid gap-3 sm:grid-cols-2"
      >
        {tagStyleOptions.map((option) => (
          <FieldLabel
            key={option.value}
            htmlFor={option.value}
            className={cn(selectedStyle === option.value && "ring-1")}
          >
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>{option.label}</FieldTitle>
                <div className="flex flex-wrap gap-1">
                  {option.examples.map((example) => (
                    <Badge
                      key={example}
                      variant="secondary"
                      className="text-xs font-normal"
                    >
                      {example}
                    </Badge>
                  ))}
                </div>
              </FieldContent>
              <RadioGroupItem
                value={option.value}
                id={option.value}
                aria-label={option.label}
              />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </SettingsSection>
  );
}

export function CuratedTagsSelector() {
  const api = useTRPC();
  const { t } = useTranslation();
  const settings = useUserSettings();

  const { savedField, failedField, markSaved, markFailed } =
    useSavedField<"curatedTags">();
  const { mutate: updateSettings, isPending: isUpdatingCuratedTags } =
    useUpdateUserSettings({
      onSuccess: () => {
        markSaved("curatedTags");
      },
      onError: () => {
        markFailed("curatedTags");
      },
    });

  const areTagIdsEqual = React.useCallback((a: string[], b: string[]) => {
    return a.length === b.length && a.every((id, index) => id === b[index]);
  }, []);

  const curatedTagIds = React.useMemo(
    () => settings?.curatedTagIds ?? [],
    [settings?.curatedTagIds],
  );
  const [localCuratedTagIds, setLocalCuratedTagIds] =
    React.useState<string[]>(curatedTagIds);
  const debouncedCuratedTagIds = useDebounce(localCuratedTagIds, 300);
  const lastServerCuratedTagIdsRef = React.useRef(curatedTagIds);
  const lastSubmittedCuratedTagIdsRef = React.useRef<string[] | null>(null);

  React.useEffect(() => {
    const hadUnsyncedLocalChanges = !areTagIdsEqual(
      localCuratedTagIds,
      lastServerCuratedTagIdsRef.current,
    );

    if (
      !hadUnsyncedLocalChanges &&
      !areTagIdsEqual(localCuratedTagIds, curatedTagIds)
    ) {
      setLocalCuratedTagIds(curatedTagIds);
    }

    lastServerCuratedTagIdsRef.current = curatedTagIds;
  }, [areTagIdsEqual, curatedTagIds, localCuratedTagIds]);

  React.useEffect(() => {
    if (isUpdatingCuratedTags) {
      return;
    }

    if (areTagIdsEqual(debouncedCuratedTagIds, curatedTagIds)) {
      lastSubmittedCuratedTagIdsRef.current = null;
      return;
    }

    if (
      lastSubmittedCuratedTagIdsRef.current &&
      areTagIdsEqual(
        lastSubmittedCuratedTagIdsRef.current,
        debouncedCuratedTagIds,
      )
    ) {
      return;
    }

    lastSubmittedCuratedTagIdsRef.current = debouncedCuratedTagIds;
    updateSettings({
      curatedTagIds:
        debouncedCuratedTagIds.length > 0 ? debouncedCuratedTagIds : null,
    });
  }, [
    areTagIdsEqual,
    curatedTagIds,
    debouncedCuratedTagIds,
    isUpdatingCuratedTags,
    updateSettings,
  ]);

  // Fetch selected tags to display their names
  const { data: selectedTagsData } = useQuery(
    api.tags.list.queryOptions(
      { ids: localCuratedTagIds },
      { enabled: localCuratedTagIds.length > 0 },
    ),
  );

  const selectedTags: ZBookmarkTags[] = React.useMemo(() => {
    const tagsMap = new Map(
      (selectedTagsData?.tags ?? []).map((tag) => [tag.id, tag]),
    );
    // Preserve the order from curatedTagIds instead of server sort order
    return localCuratedTagIds
      .map((id) => tagsMap.get(id))
      .filter((tag): tag is NonNullable<typeof tag> => tag != null)
      .map((tag) => ({
        id: tag.id,
        name: tag.name,
        attachedBy: "human" as const,
      }));
  }, [selectedTagsData?.tags, localCuratedTagIds]);

  return (
    <SettingsSection
      title={t("settings.ai.curated_tags")}
      description={t("settings.ai.curated_tags_description")}
      action={
        <SavedHint
          show={savedField === "curatedTags"}
          failed={failedField === "curatedTags"}
        />
      }
    >
      <TagsEditor
        tags={selectedTags}
        placeholder={t("settings.ai.curated_tags_placeholder")}
        onAttach={(tag) => {
          const tagId = tag.tagId;
          if (tagId) {
            setLocalCuratedTagIds((prev) => {
              if (prev.includes(tagId)) {
                return prev;
              }
              return [...prev, tagId];
            });
          }
        }}
        onDetach={(tag) => {
          setLocalCuratedTagIds((prev) => {
            return prev.filter((id) => id !== tag.tagId);
          });
        }}
        allowCreation={false}
      />
    </SettingsSection>
  );
}

export function PromptEditor() {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof zNewPromptSchema>>({
    resolver: zodResolver(
      zNewPromptSchema,
      useFormErrors({ text: t("settings.ai.prompt_required") }),
    ),
    defaultValues: {
      text: "",
      appliesTo: "all_tagging",
    },
  });

  const { mutateAsync: createPrompt, isPending: isCreating } = useMutation(
    api.prompts.create.mutationOptions({
      onSuccess: () => {
        toast({
          description: t("settings.ai.prompt_created"),
        });
        queryClient.invalidateQueries(api.prompts.list.pathFilter());
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        className="flex flex-wrap gap-2 sm:flex-nowrap"
        onSubmit={form.handleSubmit(async (value) => {
          await createPrompt(value);
          form.resetField("text");
        })}
      >
        <FormField
          control={form.control}
          name="text"
          render={({ field }) => {
            return (
              <FormItem className="min-w-full flex-1 sm:min-w-0">
                <FormControl>
                  <Input
                    placeholder={t("settings.ai.add_custom_prompt")}
                    type="text"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />

        <FormField
          control={form.control}
          name="appliesTo"
          render={({ field }) => {
            return (
              <FormItem className="flex-0">
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger aria-label={t("settings.ai.applies_to")}>
                      <SelectValue placeholder={t("settings.ai.applies_to")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all_tagging">
                        {t("settings.ai.all_tagging")}
                      </SelectItem>
                      <SelectItem value="text">
                        {t("settings.ai.text_tagging")}
                      </SelectItem>
                      <SelectItem value="images">
                        {t("settings.ai.image_tagging")}
                      </SelectItem>
                      <SelectItem value="summary">
                        {t("settings.ai.summarization")}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            );
          }}
        />
        <ActionButton
          type="submit"
          loading={isCreating}
          variant="default"
          className="items-center"
        >
          <Plus className="size-4" />
          {t("actions.add")}
        </ActionButton>
      </form>
    </Form>
  );
}

export function PromptRow({ prompt }: { prompt: ZPrompt }) {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { savedField, markSaved } = useSavedField<"prompt">();
  const { mutateAsync: updatePrompt, isPending: isUpdating } = useMutation(
    api.prompts.update.mutationOptions({
      onSuccess: () => {
        markSaved("prompt");
        queryClient.invalidateQueries(api.prompts.list.pathFilter());
      },
    }),
  );
  const { mutate: deletePrompt, isPending: isDeleting } = useMutation(
    api.prompts.delete.mutationOptions({
      onSuccess: () => {
        toast({
          description: t("settings.ai.prompt_deleted"),
        });
        queryClient.invalidateQueries(api.prompts.list.pathFilter());
      },
    }),
  );

  const form = useForm<z.infer<typeof zUpdatePromptSchema>>({
    resolver: zodResolver(
      zUpdatePromptSchema,
      useFormErrors({ text: t("settings.ai.prompt_required") }),
    ),
    defaultValues: {
      promptId: prompt.id,
      text: prompt.text,
      appliesTo: prompt.appliesTo,
    },
  });

  return (
    <Form {...form}>
      <form
        className="flex flex-wrap gap-2 sm:flex-nowrap"
        onSubmit={form.handleSubmit(async (value) => {
          await updatePrompt(value);
          // Keep any edit made while the save was in flight.
          const current = form.getValues();
          form.reset(value);
          if (current.text !== value.text) {
            form.setValue("text", current.text, { shouldDirty: true });
          }
          if (current.appliesTo !== value.appliesTo) {
            form.setValue("appliesTo", current.appliesTo, {
              shouldDirty: true,
            });
          }
        })}
      >
        <FormField
          control={form.control}
          name="promptId"
          render={({ field }) => {
            return (
              <FormItem className="hidden">
                <FormControl>
                  <Input type="hidden" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />
        <FormField
          control={form.control}
          name="text"
          render={({ field }) => {
            return (
              <FormItem className="min-w-full flex-1 sm:min-w-0">
                <FormControl>
                  <Input
                    placeholder={t("settings.ai.add_custom_prompt")}
                    type="text"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />

        <FormField
          control={form.control}
          name="appliesTo"
          render={({ field }) => {
            return (
              <FormItem className="flex-0">
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger aria-label={t("settings.ai.applies_to")}>
                      <SelectValue placeholder={t("settings.ai.applies_to")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all_tagging">
                        {t("settings.ai.all_tagging")}
                      </SelectItem>
                      <SelectItem value="text">
                        {t("settings.ai.text_tagging")}
                      </SelectItem>
                      <SelectItem value="images">
                        {t("settings.ai.image_tagging")}
                      </SelectItem>
                      <SelectItem value="summary">
                        {t("settings.ai.summarization")}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            );
          }}
        />
        <SavedHint
          show={
            savedField === "prompt" &&
            !form.formState.isDirty &&
            Object.keys(form.formState.errors).length === 0
          }
        />
        {form.formState.isDirty && (
          <ActionButton
            loading={isUpdating}
            variant="outline"
            type="submit"
            className="items-center"
          >
            {t("actions.save")}
          </ActionButton>
        )}
        <ActionButtonWithTooltip
          loading={isDeleting}
          variant="ghost"
          size="icon"
          aria-label={t("actions.delete")}
          tooltip={t("actions.delete")}
          onClick={() => deletePrompt({ promptId: prompt.id })}
          className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
          type="button"
        >
          <Trash2 className="size-4" />
        </ActionButtonWithTooltip>
      </form>
    </Form>
  );
}

export function TaggingRules() {
  const api = useTRPC();
  const { t } = useTranslation();
  const { data: prompts, isLoading } = useQuery(
    api.prompts.list.queryOptions(),
  );

  return (
    <SettingsSection
      title={t("settings.ai.tagging_rules")}
      description={t("settings.ai.tagging_rule_description")}
    >
      {prompts && prompts.length == 0 && (
        <Empty className="p-4 md:p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ScrollText />
            </EmptyMedia>
            <EmptyTitle className="text-base">
              {t("settings.ai.no_custom_prompts")}
            </EmptyTitle>
            <EmptyDescription>
              {t("settings.ai.no_custom_prompts_description")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <div className="flex flex-col gap-2">
        {isLoading && <FullPageSpinner />}
        {prompts &&
          prompts.map((prompt) => (
            <PromptRow key={prompt.id} prompt={prompt} />
          ))}
        <PromptEditor />
      </div>
    </SettingsSection>
  );
}

/**
 * Expand $tags / $aiTags / $userTags placeholders in custom prompt texts so
 * that the preview panel shows exactly what will be sent to the AI.
 *
 * The logic mirrors apps/workers/workers/inference/tagging.ts
 * `replaceTagsPlaceholders` to keep the preview accurate.
 */
function expandTagPlaceholders(
  texts: string[],
  tags: { name: string; numBookmarksByAttachedType: Record<string, number> }[],
): string[] {
  const tagsStr = `[${tags.map((t) => t.name).join(", ")}]`;
  const aiTagsStr = `[${tags
    .filter((t) => (t.numBookmarksByAttachedType["human"] ?? 0) === 0)
    .map((t) => t.name)
    .join(", ")}]`;
  const userTagsStr = `[${tags
    .filter((t) => t.numBookmarksByAttachedType["human"] ?? false)
    .map((t) => t.name)
    .join(", ")}]`;

  return texts.map((text) =>
    text
      .replaceAll("$tags", tagsStr)
      .replaceAll("$aiTags", aiTagsStr)
      .replaceAll("$userTags", userTagsStr),
  );
}

function hasTagPlaceholder(texts: string[]): boolean {
  return texts.some(
    (t) =>
      t.includes("$tags") || t.includes("$aiTags") || t.includes("$userTags"),
  );
}

export function PromptDemo() {
  const api = useTRPC();
  const { t } = useTranslation();
  const { data: prompts } = useQuery(api.prompts.list.queryOptions());
  const settings = useUserSettings();
  const clientConfig = useClientConfig();

  const tagStyle = settings?.tagStyle ?? "as-generated";
  const curatedTagIds = settings?.curatedTagIds ?? [];
  const { data: tagsData } = useQuery(
    api.tags.list.queryOptions(
      { ids: curatedTagIds },
      { enabled: curatedTagIds.length > 0 },
    ),
  );
  const inferredTagLang =
    settings?.inferredTagLang ?? clientConfig.inference.inferredTagLang;

  // Resolve curated tag names for preview
  const curatedTagNames =
    curatedTagIds.length > 0 && tagsData?.tags
      ? curatedTagIds
          .map((id) => tagsData.tags.find((tag) => tag.id === id)?.name)
          .filter((name): name is string => Boolean(name))
      : undefined;

  // Detect whether any prompt uses a tag-list placeholder ($tags / $aiTags / $userTags)
  const allPromptTexts = (prompts ?? []).map((p) => p.text);
  const needsTagExpansion = hasTagPlaceholder(allPromptTexts);

  // Fetch all tags only when a placeholder is actually used (avoids an
  // unnecessary round-trip for users who don't use this feature).
  const { data: allTagsData } = useQuery(
    api.tags.list.queryOptions({}, { enabled: needsTagExpansion }),
  );

  // Build a function that expands placeholders in a list of prompt texts.
  const withTagsExpanded = React.useCallback(
    (texts: string[]): string[] => {
      if (!needsTagExpansion || !allTagsData?.tags) return texts;
      return expandTagPlaceholders(texts, allTagsData.tags);
    },
    [needsTagExpansion, allTagsData],
  );

  return (
    <SettingsSection
      title={t("settings.ai.prompt_preview")}
      description={t("settings.ai.prompt_preview_description")}
    >
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-medium">
            {t("settings.ai.text_prompt")}
          </p>
          <code className="block whitespace-pre-wrap rounded-md bg-muted p-3 text-sm text-muted-foreground">
            {buildTextPromptUntruncated(
              inferredTagLang,
              withTagsExpanded(
                (prompts ?? [])
                  .filter(
                    (p) =>
                      p.appliesTo == "text" || p.appliesTo == "all_tagging",
                  )
                  .map((p) => p.text),
              ),
              "\n<CONTENT_HERE>\n",
              tagStyle,
              curatedTagNames,
            ).trim()}
          </code>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">
            {t("settings.ai.images_prompt")}
          </p>
          <code className="block whitespace-pre-wrap rounded-md bg-muted p-3 text-sm text-muted-foreground">
            {buildImagePrompt(
              inferredTagLang,
              withTagsExpanded(
                (prompts ?? [])
                  .filter(
                    (p) =>
                      p.appliesTo == "images" || p.appliesTo == "all_tagging",
                  )
                  .map((p) => p.text),
              ),
              tagStyle,
              curatedTagNames,
            ).trim()}
          </code>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">
            {t("settings.ai.summarization_prompt")}
          </p>
          <code className="block whitespace-pre-wrap rounded-md bg-muted p-3 text-sm text-muted-foreground">
            {buildSummaryPromptUntruncated(
              inferredTagLang,
              withTagsExpanded(
                (prompts ?? [])
                  .filter((p) => p.appliesTo == "summary")
                  .map((p) => p.text),
              ),
              "\n<CONTENT_HERE>\n",
            ).trim()}
          </code>
        </div>
      </div>
    </SettingsSection>
  );
}

function SwipeAllowanceSettings() {
  const api = useTRPC();
  const state = useQuery(api.swipeIntelligence.allowanceSettings.queryOptions(undefined, { refetchInterval: 5000 }));
  const [draft, setDraft] = React.useState<{ weeklyReserve: number; sessionReserve: number } | null>(null);
  const change = useMutation(api.swipeIntelligence.setAllowanceLimits.mutationOptions({
    onSuccess: async () => { await state.refetch(); setDraft(null); toast({ title: "AI usage limits saved" }); },
    onError: () => toast({ title: "Could not save AI usage limits", variant: "destructive" }),
  }));
  const data = state.data;
  const limits = draft ?? data;
  const dirty = !!draft && !!data && (draft.weeklyReserve !== data.weeklyReserve || draft.sessionReserve !== data.sessionReserve);
  return <SettingsSection title="AI Usage Limits" description="Reserve a portion of your shared ChatGPT subscription allowance for other activities.">
    {state.isError || !limits ? <p className="text-sm text-muted-foreground">{state.isPending ? "Loading usage limits…" : "Usage limits unavailable."}</p> : <>
      <SettingsRows>
        {([['weeklyReserve','Weekly reserve'],['sessionReserve','Session reserve']] as const).map(([key,label]) =>
          <SettingsRow key={key} label={<FieldLabel htmlFor={`swipe-${key}`}>{label}</FieldLabel>} description="Minimum remaining allowance to reserve.">
            <div className="flex items-center gap-3">
              <input id={`swipe-${key}`} type="range" min={0} max={50} step={5} value={limits[key]} disabled={change.isPending}
                aria-valuetext={`${limits[key]} percent remaining`} className="w-full min-w-0 accent-foreground"
                onChange={e => setDraft({ weeklyReserve: limits.weeklyReserve, sessionReserve: limits.sessionReserve, [key]: Number(e.currentTarget.value) })}/>
              <span className="w-10 shrink-0 text-right text-sm tabular-nums">{limits[key]}%</span>
            </div>
          </SettingsRow>)}
      </SettingsRows>
      {dirty && <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" disabled={change.isPending} onClick={() => setDraft(null)}>Discard</Button><Button type="button" size="sm" disabled={change.isPending} onClick={() => draft && change.mutate(draft)}>Save limits</Button></div>}
      <p className="text-xs text-muted-foreground">Applies to image Intelligence and Source Discovery. Processing pauses at or below either reserve, or if allowance cannot be verified. The scheduler retries automatically after its cooldown. Backup and other safety checks remain in place.</p>
      {data?.checkedAt != null && <div className="space-y-1 text-xs text-muted-foreground">
        <p>Last allowance check: {new Date(data.checkedAt).toLocaleString()}</p>
        <p>{data.weeklyRemaining == null || data.sessionRemaining == null ? "Allowance unavailable" : `Weekly ${data.weeklyRemaining}% remaining · Session ${data.sessionRemaining}% remaining`}</p>
        {allowanceWaitReason(data) && <p>{allowanceWaitReason(data)}</p>}
      </div>}
    </>}
  </SettingsSection>;
}

function SwipeImageSettings() {
  const api = useTRPC();
  const state = useQuery(api.swipeIntelligence.queueSettings.queryOptions(undefined, { refetchInterval: 5000 }));
  const change = useMutation(api.swipeIntelligence.setAutomatic.mutationOptions({
    onSuccess: async () => { await state.refetch(); },
    onError: () => { toast({ title: "Could not save image intelligence setting", variant: "destructive" }); void state.refetch(); },
  }));
  const data = state.data;
  const ready = !state.isPending && !state.isError && data != null;
  const percent = data && data.total > 0 ? Math.round(100 * data.analyzed / data.total) : 0;
  return (
    <>
      <SettingsSection title="Automatic analysis" description="Discover more in the images you save.">
        {ready && data ? <SettingsRows>
          <SettingsRow inline label={<FieldLabel htmlFor="swipe-image-auto">Automatically analyze images</FieldLabel>}
            description="Allow automatic image analysis when the host scheduler and safety checks permit it.">
            <Switch id="swipe-image-auto" checked={data.enabled} disabled={change.isPending} onCheckedChange={enabled => change.mutate({ enabled })} />
          </SettingsRow>
          <div className="space-y-2">
            <p className="text-sm font-medium">Content types</p>
            <div className="flex items-center justify-between gap-3 text-sm"><span>Images</span><span className="text-muted-foreground">Supported</span></div>
          </div>
        </SettingsRows> : state.isPending ? <p className="text-sm text-muted-foreground">Loading intelligence…</p> : (
          <div className="text-sm text-muted-foreground">Intelligence status unavailable. <button type="button" className="underline" onClick={() => void state.refetch()}>Refresh</button></div>
        )}
      </SettingsSection>
      <SettingsSection title="Library analysis" description="Active images in your library. Archived images are excluded.">
        {ready && data ? <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
            <p className="text-2xl font-semibold tabular-nums">{data.analyzed} <span className="text-sm font-normal text-muted-foreground">of {data.total} analyzed</span></p>
            {data.total > 0 && <span className="text-sm tabular-nums text-muted-foreground">{percent}%</span>}
          </div>
          {data.total > 0 && <progress className="block h-2 w-full overflow-hidden rounded-full accent-foreground" aria-label="Library analysis progress" value={data.analyzed} max={data.total} />}
          <div className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Image analysis queue">
            {[["Waiting",data.waiting],["Processing",data.running],["Needs attention",data.needsAttention]].map(([label,count]) => (
              <div key={label} className="min-w-0 rounded-md border p-2.5 sm:p-3"><p className="text-xl font-semibold tabular-nums">{count}</p><p className="break-words text-xs text-muted-foreground">{label}</p></div>
            ))}
          </div>
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>{data.enabled ? "Automatic analysis allowed. Host safeguards may defer processing." : "Automatic analysis paused. Explicit image requests and requests already dispatched may finish."}</p>
            <p>{data.total === 0 ? "No active images yet." : data.analyzed === data.total ? "Your image library is up to date." : data.needsAttention > 0 ? "Some images need attention. Failed or uncertain requests are never automatically retried." : data.running > 0 ? "Analysis in progress." : "Waiting images are processed when requested or when automatic analysis is enabled, subject to host safeguards."}</p>
          </div>
        </div> : <p className="text-sm text-muted-foreground">{state.isPending ? "Loading queue…" : "Queue status unavailable."}</p>}
      </SettingsSection>
      <SwipeAllowanceSettings />
      <SettingsSection title="AI provider" description="Swipe uses the existing Hermes subscription connection.">
        <SettingsRows>
          <SettingsRow label="Provider" inline><span className="text-sm">Hermes (OpenAI Codex)</span></SettingsRow>
          <SettingsRow label="Model" inline><span className="text-sm">GPT-6.2 Sol</span></SettingsRow>
        </SettingsRows>
        <p className="text-xs leading-relaxed text-muted-foreground">Allowance is shared with your ChatGPT account, not a Swipe-only budget. Backups take priority, and low or unknown allowance blocks dispatch. Request or retry an individual image from its Intelligence section.</p>
      </SettingsSection>
      <SettingsSection title="Privacy">
        <p className="text-sm leading-relaxed text-muted-foreground">Swipe sends only resized images and a fixed analysis prompt to its image intelligence provider. Your personal tags and notes are not sent or changed by image intelligence. Color extraction runs locally, even when analysis is paused.</p>
      </SettingsSection>
    </>
  );
}

export default function AISettings() {
  const [advancedLoaded, setAdvancedLoaded] = React.useState(false);
  const [previewLoaded, setPreviewLoaded] = React.useState(false);
  return (
    <SettingsPage title="Intelligence" description="Discover more in your creative library.">
      <SwipeImageSettings />
      <details className="group rounded-xl border bg-card p-4 sm:p-5" onToggle={event => { if (event.currentTarget.open) setAdvancedLoaded(true); }}>
        <summary className="cursor-pointer list-none rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-3 text-sm font-medium">Advanced settings <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-90">›</span></span>
          <span className="mt-1 block text-xs text-muted-foreground">Legacy AI preferences, tagging rules and prompt previews.</span>
        </summary>
        {advancedLoaded && <div className="mt-5 space-y-5">
          <p className="text-sm text-muted-foreground">These settings apply to the original inference system when configured, not Swipe image intelligence. Swipe AI keywords remain separate from personal tags.</p>
          <AIPreferences />
          <TagStyleSelector />
          <CuratedTagsSelector />
          <TaggingRules />
          <details className="rounded-md border p-3" onToggle={event => { if (event.currentTarget.open) setPreviewLoaded(true); }}>
            <summary className="cursor-pointer text-sm font-medium">Legacy prompt preview</summary>
            {previewLoaded && <div className="mt-3"><PromptDemo /></div>}
          </details>
        </div>}
      </details>
    </SettingsPage>
  );
}
