"use client";

import { useEffect, useRef } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useTranslation } from "@/lib/i18n/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useUpdateTag } from "@karakeep/shared-react/hooks/tags";

const formSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required"),
});

export function RenameTagModal({
  tag,
  open,
  setOpen,
  onMergeRequested,
}: {
  tag: { id: string; name: string; numBookmarks?: number };
  onMergeRequested?: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingMerge = useRef(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: tag.name },
  });

  useEffect(() => {
    if (open) {
      form.reset({ name: tag.name });
    }
  }, [open, tag.name, form]);

  const { mutate: updateTag, isPending } = useUpdateTag({
    onSuccess: () => {
      toast({ description: t("toasts.tags.updated") });
      setOpen(false);
    },
    onError: (e) => {
      if (
        onMergeRequested &&
        e.data?.code === "BAD_REQUEST" &&
        e.message === "Tag name already exists. You might want to consider a merge instead."
      ) {
        form.setError("name", {
          type: "duplicate",
          message: "This tag already exists. Choose Merge instead to combine the tags.",
        });
        return;
      }
      toast({ variant: "destructive", description: e.message });
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          form.reset({ name: tag.name });
        }
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          if (inputRef.current) {
            event.preventDefault();
            inputRef.current.focus();
            inputRef.current.select();
          }
        }}
        onCloseAutoFocus={() => {
          if (pendingMerge.current) {
            pendingMerge.current = false;
            onMergeRequested?.();
          }
        }}
      >
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) => {
              updateTag({ tagId: tag.id, name: values.name });
            })}
          >
            <DialogHeader>
              <DialogTitle>{t("tags.rename_tag")}</DialogTitle>
              <DialogDescription>
                {tag.numBookmarks === undefined
                  ? "This renames the tag everywhere it is used."
                  : tag.numBookmarks === 0
                    ? "This renames the unused tag."
                    : `This renames the tag across ${tag.numBookmarks} saved ${tag.numBookmarks === 1 ? "item" : "items"}.`}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("tags.tag_name")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("tags.enter_tag_name")}
                        {...field}
                        ref={(element) => {
                          field.ref(element);
                          inputRef.current = element;
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              {onMergeRequested && form.formState.errors.name?.type === "duplicate" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    pendingMerge.current = true;
                    setOpen(false);
                  }}
                >
                  Merge instead
                </Button>
              )}
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {t("actions.cancel")}
                </Button>
              </DialogClose>
              <ActionButton type="submit" loading={isPending}>
                {t("actions.save")}
              </ActionButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
