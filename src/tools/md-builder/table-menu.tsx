import type { ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ellipsis,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn } from "@/lib/utils";
import type { TableAction } from "@/tools/md-builder/editor/table-commands";
import { HEADER_ROW } from "@/tools/md-builder/lib/table-edit";
import type { CellSpot } from "@/tools/md-builder/lib/use-document-editor";

const COPY = MD_BUILDER_COPY.table;

const ALIGN_OPTIONS = [
  { align: "left", label: COPY.aligns.left, icon: <AlignLeft /> },
  { align: "center", label: COPY.aligns.center, icon: <AlignCenter /> },
  { align: "right", label: COPY.aligns.right, icon: <AlignRight /> },
] as const;

interface TableMenuProps {
  spot: CellSpot;
  onOpenChange: (isOpen: boolean) => void;
  onAction: (action: TableAction) => void;
}

export function TableMenu({ spot, onOpenChange, onAction }: TableMenuProps) {
  const { box, row, column, rowCount, columnCount, align } = spot;
  const isHeader = row === HEADER_ROW;

  function item(action: TableAction, icon: ReactNode, label: string, isDisabled = false) {
    return (
      <DropdownMenuItem disabled={isDisabled} onClick={() => onAction(action)}>
        {icon}
        {label}
      </DropdownMenuItem>
    );
  }

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute z-1 outline-2 -outline-offset-1 outline-primary"
        style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
      />
      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              size="icon-xs"
              tabIndex={-1}
              aria-label={COPY.menu}
              onMouseDown={(event) => event.preventDefault()}
              className="absolute z-2 h-3 w-6 -translate-x-full -translate-y-1/2 before:absolute before:-inset-1.5"
              style={{ top: box.top, left: box.left + box.width - 4 }}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{COPY.row}</DropdownMenuLabel>
            {item({ kind: "insert-row", side: "above" }, <Plus />, COPY.insertAbove, isHeader)}
            {item({ kind: "insert-row", side: "below" }, <Plus />, COPY.insertBelow)}
            {item({ kind: "move-row", step: -1 }, <ArrowUp />, COPY.moveUp, row <= 0)}
            {item(
              { kind: "move-row", step: 1 },
              <ArrowDown />,
              COPY.moveDown,
              isHeader || row === rowCount - 1,
            )}
            {item({ kind: "delete-row" }, <Trash2 />, COPY.deleteRow, isHeader)}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{COPY.column}</DropdownMenuLabel>
            {item({ kind: "insert-column", side: "left" }, <Plus />, COPY.insertLeft)}
            {item({ kind: "insert-column", side: "right" }, <Plus />, COPY.insertRight)}
            {item({ kind: "move-column", step: -1 }, <ArrowLeft />, COPY.moveLeft, column === 0)}
            {item(
              { kind: "move-column", step: 1 },
              <ArrowRight />,
              COPY.moveRight,
              column === columnCount - 1,
            )}
            {item({ kind: "delete-column" }, <Trash2 />, COPY.deleteColumn, columnCount === 1)}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{COPY.align}</DropdownMenuLabel>
            <div className="flex">
              {ALIGN_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.align}
                  aria-label={option.label}
                  onClick={() =>
                    onAction({
                      kind: "align",
                      align: option.align === align ? "none" : option.align,
                    })
                  }
                  className={cn("flex-1 justify-center", option.align === align && "text-primary")}
                >
                  {option.icon}
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => onAction({ kind: "delete-table" })}
          >
            <Trash2 />
            {COPY.deleteTable}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
