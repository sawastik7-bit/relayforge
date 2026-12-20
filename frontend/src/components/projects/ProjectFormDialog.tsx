import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { createProject, updateProject } from "@/api/projects";
import { toErrorMessage } from "@/api/client";
import { useProjects } from "@/context/ProjectsContext";
import type { Project } from "@/types/api";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";

// Mirrors the backend validation: name 1–100 chars, description optional string.
const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required")
    .max(100, "Project name must be at most 100 characters"),
  description: z.string().max(1000, "Description is too long (max 1000 characters)").optional(),
});

type ProjectValues = z.infer<typeof projectSchema>;

export function ProjectFormDialog({
  open,
  project,
  onClose,
  onSaved,
}: {
  open: boolean;
  project?: Project | null;
  onClose: () => void;
  onSaved?: (project: Project) => void;
}) {
  const { upsert } = useProjects();
  const [serverError, setServerError] = useState<string | null>(null);
  const isEdit = Boolean(project);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: "", description: "" },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ name: project?.name ?? "", description: project?.description ?? "" });
  }, [open, project, reset]);

  const onSubmit = async (values: ProjectValues) => {
    setServerError(null);
    try {
      const saved = project
        ? await updateProject(project.id, {
            name: values.name,
            description: values.description ?? "",
          })
        : await createProject({ name: values.name, description: values.description ?? "" });

      upsert(saved);
      toast.success(project ? "Project updated" : "Project created");
      // Close first so a caller's own navigation (e.g. open the new project)
      // runs after any query-string cleanup and wins.
      onClose();
      onSaved?.(saved);
    } catch (error) {
      setServerError(toErrorMessage(error));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit project" : "New project"}
      description={
        isEdit
          ? "Update the name or description. Endpoints and keys are untouched."
          : "Projects group endpoints, API keys and events. Use one per environment or service."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit(onSubmit)}
            loading={isSubmitting}
            type="submit"
          >
            {isEdit ? "Save changes" : "Create project"}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2.5 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <Field
          label="Name"
          htmlFor="project-name"
          hint="1–100 characters"
          error={errors.name?.message}
          required
        >
          <Input
            id="project-name"
            placeholder="Billing service"
            invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </Field>

        <Field
          label="Description"
          htmlFor="project-description"
          hint="Optional"
          error={errors.description?.message}
        >
          <Textarea
            id="project-description"
            rows={3}
            placeholder="What sends events into this project?"
            invalid={Boolean(errors.description)}
            {...register("description")}
          />
        </Field>
      </form>
    </Modal>
  );
}
