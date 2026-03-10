import ProjectAttachments from "./ProjectAttachements";
import { FileText, Download } from "lucide-react";

// Small helper: decode escaped HTML (like "&lt;table&gt;")
function decodeHtml(html) {
  if (!html) return "";
  const txt = document.createElement("textarea");
  txt.innerHTML = html;
  return txt.value;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProjectInfo({ project }) {
  if (!project) return null;

  return (
    <section className="max-w-3xl mx-auto mb-12 px-4 sm:px-0">
      <h1 className="text-4xl font-extrabold text-zinc-800 mb-3 border-b-2 border-indigo-500 pb-2 inline-block">
        {project.name}
      </h1>

      {/* Render description as HTML (decoded if backend escaped it) */}
      <div
        className="prose max-w-none text-lg text-zinc-700 leading-relaxed overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: decodeHtml(project.description) }}
      />

      {/* General Plan Attachment */}
      {project.general_plan_attachment && (
        <div className="mt-8 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-indigo-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-indigo-900">General Plan</p>
              <a
                href={`${BASE_URL}/${project.general_plan_attachment}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 hover:text-indigo-700 hover:underline truncate block text-sm"
              >
                {project.general_plan_attachment}
              </a>
            </div>
            <a
              href={`${BASE_URL}/${project.general_plan_attachment}`}
              download
              className="flex items-center gap-1 px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition text-sm flex-shrink-0"
            >
              <Download className="w-4 h-4" />
              Download
            </a>
          </div>
        </div>
      )}

      {/* Attachments */}
      <ProjectAttachments projectId={project.id} />
    </section>
  );
}