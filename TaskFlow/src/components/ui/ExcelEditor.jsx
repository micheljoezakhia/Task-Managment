import React, { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";

export default function ExcelDescriptionEditor({ value = "", onChange }) {
  const [html, setHtml] = useState(value);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    onUpdate: ({ editor }) => {
      const newHtml = editor.getHTML();
      setHtml(newHtml);
      onChange && onChange(newHtml);
    },
    editorProps: {
      handlePaste(view, event, slice) {
        const clipboardData = event.clipboardData;
        if (!clipboardData) return false;

        const html = clipboardData.getData("text/html");
        if (html?.includes("<table")) {
          const parser = new DOMParser();
          const doc = parser.parseFromString(html, "text/html");
          const table = doc.querySelector("table");
          if (table) {
            const rows = Array.from(table.rows).map((row) => ({
              type: "tableRow",
              content: Array.from(row.cells).map((cell) => ({
                type: "tableCell",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: cell.innerText }],
                  },
                ],
              })),
            }));

            const transaction = view.state.tr.replaceSelectionWith(
              view.state.schema.nodes.table.create({}, rows)
            );
            view.dispatch(transaction);
            return true;
          }
        }
        return false;
      },
    },
  });

  if (!editor) return null;

  return (
    <div className="w-full">
      <div className="border border-gray-300 rounded-md p-2 overflow-x-auto">
        <EditorContent editor={editor} className="min-h-[150px] w-full excel-editor-content" />
      </div>

      <style>{`
        .excel-editor-content table {
          border-collapse: collapse;
          width: 100%;
        }
        .excel-editor-content th,
        .excel-editor-content td {
          border: 1px solid #999;
          padding: 6px 10px;
          text-align: left;
          min-width: 50px;
          word-break: break-word;
        }
        .excel-editor-content th {
          background-color: #f3f3f3;
          font-weight: 600;
        }
        .excel-editor-content td:empty::after {
          content: "\\00a0";
        }
        @media (max-width: 640px) {
          .excel-editor-content th,
          .excel-editor-content td {
            padding: 4px 6px;
            font-size: 14px;
          }
        }
      `}</style>
    </div>
  );
}
