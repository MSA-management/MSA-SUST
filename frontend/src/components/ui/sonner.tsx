import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Toasts with a light tint by type: green for success, red for errors, amber for warnings,
 * blue for info. Soft background, coloured border and icon, normal text colour.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-md",
          success:
            "group-[.toaster]:!bg-emerald-50 group-[.toaster]:!border-emerald-200 [&_[data-icon]]:text-emerald-600 dark:group-[.toaster]:!bg-emerald-950/60 dark:group-[.toaster]:!border-emerald-900 dark:[&_[data-icon]]:text-emerald-400",
          error:
            "group-[.toaster]:!bg-red-50 group-[.toaster]:!border-red-200 [&_[data-icon]]:text-red-600 dark:group-[.toaster]:!bg-red-950/60 dark:group-[.toaster]:!border-red-900 dark:[&_[data-icon]]:text-red-400",
          warning:
            "group-[.toaster]:!bg-amber-50 group-[.toaster]:!border-amber-200 [&_[data-icon]]:text-amber-600 dark:group-[.toaster]:!bg-amber-950/60 dark:group-[.toaster]:!border-amber-900 dark:[&_[data-icon]]:text-amber-400",
          info:
            "group-[.toaster]:!bg-blue-50 group-[.toaster]:!border-blue-200 [&_[data-icon]]:text-blue-700 dark:group-[.toaster]:!bg-blue-950/60 dark:group-[.toaster]:!border-blue-900 dark:[&_[data-icon]]:text-blue-400",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
