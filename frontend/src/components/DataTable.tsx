import type { ReactNode } from "react";
import { PaginationBar } from "@/components/PaginationBar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column<T> {
  label: string;
  cell: (row: T) => ReactNode;
  align?: "right";
  /** Some em telas estreitas. */
  wide?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  loading: boolean;
  empty: string;
  total: number;
  page: number;
  onPageChange: (page: number) => void;
  unit: string;
}

export function DataTable<T>({ rows, columns, rowKey, loading, empty, total, page, onPageChange, unit }: DataTableProps<T>) {
  const style = (column: Column<T>) => cn(column.align === "right" && "text-right", column.wide && "max-xl:hidden", column.className);
  return <>
    <div className="overflow-x-auto border-t">
      <Table>
        <TableHeader><TableRow className="hover:bg-transparent">
          {columns.map((column) => <TableHead key={column.label} className={style(column)}>{column.label}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>
          {loading ? Array.from({ length: 6 }, (_, row) => <TableRow key={row}>
            {columns.map((column) => <TableCell key={column.label} className={style(column)}><Skeleton className="h-4 w-full" /></TableCell>)}
          </TableRow>) : rows.length === 0 ? <TableRow className="hover:bg-transparent">
            <TableCell colSpan={columns.length} className="whitespace-normal py-14 text-center text-muted-foreground">{empty}</TableCell>
          </TableRow> : rows.map((row) => <TableRow key={rowKey(row)}>
            {columns.map((column) => <TableCell key={column.label} className={style(column)}>{column.cell(row)}</TableCell>)}
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
    <PaginationBar total={total} page={page} onPageChange={onPageChange} label={unit} />
  </>;
}

/** Célula de duas linhas: o dado principal em cima e o complemento embaixo. */
export function TwoLines({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return <div className="max-w-72 leading-5">
    <p className="truncate font-medium">{main || "—"}</p>
    {sub && <p className="truncate text-[13px] text-muted-foreground">{sub}</p>}
  </div>;
}
