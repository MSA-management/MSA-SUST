import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { POST_LABEL, postKeys, type PostType } from "@/lib/posts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
} from "@/components/ui/alert-dialog";

/**
 * Moderator: delete an achievement or blog for good, with an optional reason for the author.
 * `onDeleted` runs before the post lists refresh (e.g. to leave the post's own page first).
 */
export function DeletePostButton({
  post,
  onDeleted,
  size = "default",
}: {
  post: { id: number; type: PostType; title: string };
  onDeleted?: () => Promise<unknown> | void;
  size?: "default" | "sm";
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const label = POST_LABEL[post.type].one;

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/posts/${post.id}/delete`, "POST", { feedback: reason });
      toast.success(`${label} deleted`);
      await onDeleted?.();
      void queryClient.invalidateQueries({ queryKey: postKeys.all });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog onOpenChange={() => setReason("")}>
      <AlertDialogTrigger asChild>
        <Button
          disabled={busy}
          variant="outline"
          size={size}
          className={size === "sm" ? "h-9 rounded-md text-destructive" : "min-h-11 rounded-xl text-destructive"}
          aria-label={`Delete ${label.toLowerCase()} "${post.title}"`}
        >
          <Trash2 className="size-4" /> Delete{size === "sm" ? "" : ` ${label.toLowerCase()}`}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{post.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            It is removed for good and can't be restored. The author is notified, with your reason if you give one.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          placeholder="Reason for the author (optional)"
          className="rounded-xl"
        />
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11 rounded-xl">Keep it</AlertDialogCancel>
          <AlertDialogAction className="min-h-11 rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={remove}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
