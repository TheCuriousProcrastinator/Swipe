"use client";

import {
  createElement,
  useEffect,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import {
  useBookmarkDisplaySettings,
  useBookmarkViewMode,
  useGridColumns,
} from "@/lib/userLocalSettings/bookmarksLayout";
import {
  updateBookmarksLayout,
  updateGridColumns,
  updateImageFit,
  updateShowNewItemCard,
  updateShowNotes,
  updateShowTags,
  updateShowTitle,
} from "@/lib/userLocalSettings/userLocalSettings";
import {
  Check,
  Heading,
  Image,
  Square,
  LayoutDashboard,
  LayoutGrid,
  LayoutList,
  List,
  Laptop,
  Moon,
  Sun,
  SunMoon,
  LucideIcon,
  NotepadText,
  SlidersHorizontal,
  SquarePlus,
  Tag,
} from "lucide-react";

type LayoutType = "masonry" | "clean" | "grid" | "list" | "compact";

const iconMap: Record<LayoutType, LucideIcon> = {
  clean: Square,
  masonry: LayoutDashboard,
  grid: LayoutGrid,
  list: LayoutList,
  compact: List,
};

const THEME_OPTIONS = [
  { value: "light", icon: Sun, label: "options.light_mode" },
  { value: "dark", icon: Moon, label: "options.dark_mode" },
  { value: "system", icon: Laptop, label: "options.system_mode" },
] as const;

export function ThemeSelector() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center justify-between gap-2 px-2 py-1 text-sm">
      <div className="flex items-center gap-2">
        <SunMoon className="size-4 text-muted-foreground" />
        {t("options.theme")}
      </div>
      <div className="flex items-center gap-0.5 rounded-md bg-muted p-0.5">
        {THEME_OPTIONS.map(({ value, icon: Icon, label }) => (
          <DropdownMenuItem
            key={value}
            role="menuitemradio"
            aria-checked={theme === value}
            aria-label={t(label)}
            title={t(label)}
            // Keep the menu open so the change can be previewed
            onSelect={(e) => {
              e.preventDefault();
              setTheme(value);
            }}
            className={cn(
              "rounded px-2 py-1 focus:bg-background/60",
              theme === value &&
                "bg-background shadow-sm focus:bg-background [&_svg]:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
          </DropdownMenuItem>
        ))}
      </div>
    </div>
  );
}

export default function ViewOptions({
  showGridOptions = true,
  showThemeOptions = true,
}: {
  showGridOptions?: boolean;
  showThemeOptions?: boolean;
}) {
  const { t } = useTranslation();
  const layout = useBookmarkViewMode();
  const gridColumns = useGridColumns();
  const actualDisplaySettings = useBookmarkDisplaySettings();
  const [tempColumns, setTempColumns] = useState(gridColumns);
  const [, startTransition] = useTransition();

  // Optimistic state for all toggles
  const [optimisticDisplaySettings, setOptimisticDisplaySettings] =
    useOptimistic(actualDisplaySettings);

  const [optimisticLayout, setOptimisticLayout] = useOptimistic(layout);

  const [optimisticImageFit, setOptimisticImageFit] = useOptimistic(
    actualDisplaySettings.imageFit,
  );

  const showColumnSlider =
    optimisticLayout === "grid" || optimisticLayout === "masonry" || optimisticLayout === "clean";

  // Update temp value when actual value changes
  useEffect(() => {
    setTempColumns(gridColumns);
  }, [gridColumns]);

  // Handlers with optimistic updates
  const handleLayoutChange = (newLayout: LayoutType) => {
    startTransition(async () => {
      setOptimisticLayout(newLayout);
      await updateBookmarksLayout(newLayout);
    });
  };

  const handleShowNotesChange = (checked: boolean) => {
    startTransition(async () => {
      setOptimisticDisplaySettings({
        ...optimisticDisplaySettings,
        showNotes: checked,
      });
      await updateShowNotes(checked);
    });
  };

  const handleShowTagsChange = (checked: boolean) => {
    startTransition(async () => {
      setOptimisticDisplaySettings({
        ...optimisticDisplaySettings,
        showTags: checked,
      });
      await updateShowTags(checked);
    });
  };

  const handleShowTitleChange = (checked: boolean) => {
    startTransition(async () => {
      setOptimisticDisplaySettings({
        ...optimisticDisplaySettings,
        showTitle: checked,
      });
      await updateShowTitle(checked);
    });
  };

  const handleShowNewItemCardChange = (checked: boolean) => {
    startTransition(async () => {
      setOptimisticDisplaySettings({
        ...optimisticDisplaySettings,
        showNewItemCard: checked,
      });
      await updateShowNewItemCard(checked);
    });
  };

  const handleImageFitChange = (fit: "cover" | "contain") => {
    startTransition(async () => {
      setOptimisticImageFit(fit);
      await updateImageFit(fit);
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={showThemeOptions ? "Appearance" : "View options"}
          className="select-none"
        >
          <SlidersHorizontal className="size-[18px]" size={18} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        fadeOnly
        className="w-64"
      >
        <DropdownMenuLabel>
          {showThemeOptions ? t("swipe.appearance", { defaultValue: "Appearance" }) : t("swipe.view_options", { defaultValue: "View options" })}
        </DropdownMenuLabel>
        {showThemeOptions && <ThemeSelector />}
        {showGridOptions && (
          <>
        {showThemeOptions && <DropdownMenuSeparator />}
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t("view_options.layout")}
        </DropdownMenuLabel>
        {(Object.keys(iconMap) as LayoutType[]).map((key) => (
          <DropdownMenuItem
            key={key}
            className="cursor-pointer"
            onSelect={(e) => {
              e.preventDefault();
              handleLayoutChange(key);
            }}
          >
            {createElement(iconMap[key])}
            <span>{key === "clean" ? "Clean" : t(`layouts.${key}`)}</span>
            {optimisticLayout === key && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}

        {showColumnSlider && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 pb-3 pt-1.5">
              <div className="mb-3 flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("view_options.columns")}</span>
                <span>{tempColumns}</span>
              </div>
              <Slider
                value={[tempColumns]}
                onValueChange={([value]) => setTempColumns(value)}
                onValueCommit={([value]) => updateGridColumns(value)}
                min={1}
                max={6}
                step={1}
                className="w-full"
              />
            </div>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t("view_options.display_options")}
        </DropdownMenuLabel>
        {optimisticLayout !== "clean" && <>
        <div className="flex items-center justify-between px-2 py-1.5 max-sm:min-h-11">
          <Label
            htmlFor="show-notes"
            className="flex flex-1 cursor-pointer items-center gap-2 font-normal leading-normal"
          >
            <NotepadText className="size-4 text-muted-foreground" />
            <span>{t("view_options.show_note_previews")}</span>
          </Label>
          <Switch
            id="show-notes"
            checked={optimisticDisplaySettings.showNotes}
            onCheckedChange={handleShowNotesChange}
          />
        </div>
        <div className="flex items-center justify-between px-2 py-1.5 max-sm:min-h-11">
          <Label
            htmlFor="show-tags"
            className="flex flex-1 cursor-pointer items-center gap-2 font-normal leading-normal"
          >
            <Tag className="size-4 text-muted-foreground" />
            <span>{t("view_options.show_tags")}</span>
          </Label>
          <Switch
            id="show-tags"
            checked={optimisticDisplaySettings.showTags}
            onCheckedChange={handleShowTagsChange}
          />
        </div>
        <div className="flex items-center justify-between px-2 py-1.5 max-sm:min-h-11">
          <Label
            htmlFor="show-title"
            className="flex flex-1 cursor-pointer items-center gap-2 font-normal leading-normal"
          >
            <Heading className="size-4 text-muted-foreground" />
            <span>{t("view_options.show_title")}</span>
          </Label>
          <Switch
            id="show-title"
            checked={optimisticDisplaySettings.showTitle}
            onCheckedChange={handleShowTitleChange}
          />
        </div>
        </>}
        <div className="flex items-center justify-between px-2 py-1.5 max-sm:min-h-11">
          <Label
            htmlFor="show-new-item-card"
            className="flex flex-1 cursor-pointer items-center gap-2 font-normal leading-normal"
          >
            <SquarePlus className="size-4 text-muted-foreground" />
            <span>{t("view_options.show_new_item_card")}</span>
          </Label>
          <Switch
            id="show-new-item-card"
            checked={optimisticDisplaySettings.showNewItemCard}
            onCheckedChange={handleShowNewItemCardChange}
          />
        </div>

        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t("view_options.image_options")}
        </DropdownMenuLabel>
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={(e) => {
            e.preventDefault();
            handleImageFitChange("cover");
          }}
        >
          <Image />
          <span>{t("view_options.image_fit_cover")}</span>
          {optimisticImageFit === "cover" && <Check className="ml-auto" />}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={(e) => {
            e.preventDefault();
            handleImageFitChange("contain");
          }}
        >
          <Image />
          <span>{t("view_options.image_fit_contain")}</span>
          {optimisticImageFit === "contain" && <Check className="ml-auto" />}
        </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
