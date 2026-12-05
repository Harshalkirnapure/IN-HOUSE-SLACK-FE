// TODO (v2): per-person workload heatmap backed by the analytics endpoint.
export interface WorkloadHeatmapProps {
  projectId: string;
}

/**
 * Extension point for the v2 workload view. Rendered nowhere yet.
 */
export function WorkloadHeatmap(_props: WorkloadHeatmapProps) {
  // TODO (v2): render a calendar heatmap of open tasks per assignee.
  return null;
}
