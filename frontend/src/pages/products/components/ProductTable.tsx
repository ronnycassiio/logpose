import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ProductTableProps {
  title: string;
  columns: string[];
  rows: ReactNode[][];
  rowIds: number[];
  onRowEdit: (id: number) => void;
}

export function ProductTable({ title, columns, rows, rowIds, onRowEdit }: ProductTableProps) {
  return (
    <div>
      <h3 className="px-4 pb-1 pt-4 text-sm font-semibold">{title}<span className="ml-2 font-normal text-muted-foreground tabular-nums">{rows.length}</span></h3>
      <Table>
        <TableHeader><TableRow className="hover:bg-transparent">
          {columns.map((column, index) => <TableHead key={column} className={index ? "text-right" : "w-2/5"}>{column}</TableHead>)}
          <TableHead className="w-20 text-right">Ações</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => <TableRow key={rowIds[rowIndex]}>
            {row.map((cell, index) => <TableCell key={index} className={index ? "text-right tabular-nums" : "font-medium"}>{cell}</TableCell>)}
            <TableCell className="text-right"><Button variant="ghost" size="sm" className="-mr-2" onClick={() => onRowEdit(rowIds[rowIndex])}>Editar</Button></TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
  );
}
