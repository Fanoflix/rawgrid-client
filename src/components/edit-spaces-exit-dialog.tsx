import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { SHELL_COPY } from "@/copy/shell";

interface EditSpacesExitDialogProps {
  isOpen: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
  onKeep: () => void;
}

export function EditSpacesExitDialog({
  isOpen,
  onKeepEditing,
  onDiscard,
  onKeep,
}: EditSpacesExitDialogProps) {
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onKeepEditing();
      }}
    >
      <AlertDialogContent>
        <AlertDialogDescription className="text-xs">
          {SHELL_COPY.exitEditing.message}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel size="xs">{SHELL_COPY.exitEditing.keepEditing}</AlertDialogCancel>
          <Button type="button" variant="outline" size="xs" onClick={onDiscard}>
            {SHELL_COPY.exitEditing.discard}
          </Button>
          <AlertDialogAction size="xs" onClick={onKeep}>
            {SHELL_COPY.exitEditing.keep}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
