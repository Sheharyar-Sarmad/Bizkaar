
"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import {
  Check,
  ChevronDown,
  Search,
} from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  icon?: ReactNode;
}

export interface CustomSelectProps {
  options: CustomSelectOption[];

  value?: string;
  defaultValue?: string;

  onValueChange?: (value: string) => void;

  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;

  label?: string;
  name?: string;
  id?: string;

  disabled?: boolean;
  required?: boolean;
  searchable?: boolean;
  clearable?: boolean;

  size?: "sm" | "md" | "lg";

  className?: string;
  triggerClassName?: string;
  contentClassName?: string;

  "aria-label"?: string;
  "aria-describedby"?: string;

  align?: "start" | "center" | "end";
  side?: "top" | "bottom";

  renderValue?: (option: CustomSelectOption) => ReactNode;
}

const TRIGGER_BASE =
  "flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-all duration-150 hover:border-ring/60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/20";

const SIZE_CLASSES = {
  sm: "h-8 text-xs",
  md: "h-10 text-sm",
  lg: "h-11 text-sm",
};

const MENU_BASE =
  "absolute z-[100] max-h-72 min-w-full overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_40px_-12px_rgb(0_0_0/0.2)]";

export default function CustomSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select an option",
  searchPlaceholder = "Search options...",
  emptyMessage = "No options found.",
  label,
  name,
  id,
  disabled = false,
  required = false,
  searchable = false,
  clearable = false,
  size = "md",
  className,
  triggerClassName,
  contentClassName,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  align = "start",
  side = "bottom",
  renderValue,
}: CustomSelectProps) {
  const generatedId = useId();

  const triggerId = id ?? `custom-select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;
  const labelId = `${triggerId}-label`;
  const searchId = `${triggerId}-search`;

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = useState(
    defaultValue ?? "",
  );

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedValue = isControlled
    ? value
    : internalValue;

  const selectedOption = useMemo(
    () => options.find((option) => option.value === selectedValue),
    [options, selectedValue],
  );

  const filteredOptions = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return options;

    return options.filter((option) => {
      return (
        option.label.toLowerCase().includes(term) ||
        option.description?.toLowerCase().includes(term)
      );
    });
  }, [options, search]);

  const enabledOptions = useMemo(
    () => filteredOptions.filter((option) => !option.disabled),
    [filteredOptions],
  );

  const selectedIndex = enabledOptions.findIndex(
    (option) => option.value === selectedValue,
  );

  const [direction, setDirection] = useState<"up" | "down">("down");

  const choose = useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setInternalValue(nextValue);
      }

      onValueChange?.(nextValue);

      setOpen(false);
      setSearch("");

      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    },
    [isControlled, onValueChange],
  );

  const close = useCallback(() => {
    setOpen(false);
    setSearch("");
    setActiveIndex(0);
  }, []);

  const openMenu = useCallback(
    (nextDirection: "up" | "down" = side === "top" ? "up" : "down") => {
      if (disabled) return;

      setDirection(nextDirection);
      setSearch("");

      const index = Math.max(selectedIndex, 0);

      setActiveIndex(index);
      setOpen(true);
    },
    [disabled, selectedIndex, side],
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (!rootRef.current?.contains(target)) {
        close();
      }
    };

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;

    const current = enabledOptions[activeIndex];

    if (!current) return;

    optionRefs.current.get(current.value)?.scrollIntoView({
      block: "nearest",
    });
  }, [activeIndex, enabledOptions, open]);

  useEffect(() => {
    if (!open || !searchable) return;

    const frame = requestAnimationFrame(() => {
      searchRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;

    setActiveIndex((current) =>
      Math.min(current, Math.max(enabledOptions.length - 1, 0)),
    );
  }, [enabledOptions.length, open]);

  function handleTriggerKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();

        if (!open) {
          openMenu("down");
        } else {
          setActiveIndex((current) =>
            Math.min(current + 1, enabledOptions.length - 1),
          );
        }
        break;

      case "ArrowUp":
        event.preventDefault();

        if (!open) {
          openMenu("up");
        } else {
          setActiveIndex((current) => Math.max(current - 1, 0));
        }
        break;

      case "Enter":
      case " ":
        event.preventDefault();

        if (open) {
          const option = enabledOptions[activeIndex];

          if (option) choose(option.value);
        } else {
          openMenu();
        }
        break;

      case "Home":
        if (open) {
          event.preventDefault();
          setActiveIndex(0);
        }
        break;

      case "End":
        if (open) {
          event.preventDefault();
          setActiveIndex(Math.max(enabledOptions.length - 1, 0));
        }
        break;
    }
  }

  function handleSearchKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((current) =>
          Math.min(current + 1, enabledOptions.length - 1),
        );
        break;

      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((current) => Math.max(current - 1, 0));
        break;

      case "Enter": {
        event.preventDefault();

        const option = enabledOptions[activeIndex];

        if (option) choose(option.value);
        break;
      }

      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;

      case "End":
        event.preventDefault();
        setActiveIndex(Math.max(enabledOptions.length - 1, 0));
        break;

      case "Tab":
        close();
        break;
    }
  }

  const selectedContent = selectedOption
    ? renderValue
      ? renderValue(selectedOption)
      : selectedOption.label
    : (
      <span className="text-muted-foreground">
        {placeholder}
      </span>
    );

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 ${className ?? ""}`}
    >
      {label && (
        <label
          id={labelId}
          htmlFor={triggerId}
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        aria-labelledby={label ? labelId : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-describedby={ariaDescribedBy}
        aria-required={required}
        aria-invalid={false}
        onClick={() => {
          if (open) {
            close();
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`${TRIGGER_BASE} ${SIZE_CLASSES[size]} ${triggerClassName ?? ""}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-left">
          {selectedContent}
        </span>

        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {name && (
        <input
          type="hidden"
          name={name}
          value={selectedValue ?? ""}
          disabled={disabled}
          required={required}
        />
      )}

      {open && (
        <div
          className={`${MENU_BASE} ${contentClassName ?? ""} ${
            side === "top"
              ? "bottom-[calc(100%+6px)]"
              : "top-[calc(100%+6px)]"
          } ${
            align === "end"
              ? "right-0"
              : align === "center"
                ? "left-1/2 -translate-x-1/2"
                : "left-0"
          }`}
        >
          {searchable && (
            <div className="border-b border-border p-2">
              <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-2.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <Search
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />

                <input
                  ref={searchRef}
                  id={searchId}
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  aria-controls={listboxId}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>
          )}

          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel ?? label ?? placeholder}
            aria-activedescendant={
              enabledOptions[activeIndex]
                ? `${listboxId}-${enabledOptions[activeIndex].value}`
                : undefined
            }
            className="max-h-60 overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent]"
          >
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((option) => {
                const selected = option.value === selectedValue;
                const active =
                  enabledOptions[activeIndex]?.value === option.value;

                return (
                  <button
                    key={option.value}
                    ref={(element) => {
                      if (element) {
                        optionRefs.current.set(option.value, element);
                      } else {
                        optionRefs.current.delete(option.value);
                      }
                    }}
                    id={`${listboxId}-${option.value}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={option.disabled}
                    onMouseEnter={() => {
                      const index = enabledOptions.findIndex(
                        (item) => item.value === option.value,
                      );

                      if (index >= 0) setActiveIndex(index);
                    }}
                    onClick={() => choose(option.value)}
                    className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-foreground hover:bg-accent/70"
                    } ${
                      active && !selected
                        ? "bg-accent/70"
                        : ""
                    }`}
                  >
                    {option.icon && (
                      <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
                        {option.icon}
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        {option.label}
                      </span>

                      {option.description && (
                        <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                          {option.description}
                        </span>
                      )}
                    </span>

                    {selected && (
                      <Check
                        aria-hidden
                        className="size-4 shrink-0 text-primary"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {clearable && selectedValue && (
            <div className="border-t border-border p-1.5">
              <button
                type="button"
                onClick={() => choose("")}
                className="flex h-9 w-full items-center rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
