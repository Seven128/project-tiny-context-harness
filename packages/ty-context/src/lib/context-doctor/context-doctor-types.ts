import {
  DEFAULT_CONTEXT_TOTAL_SOFT_BUDGET_BYTES,
  DEFAULT_CONTEXT_TOTAL_WARNING_BUDGET_BYTES,
} from "../context-default-footprint.js";
import {
  DEFAULT_CONTEXT_MATCH_SOFT_BUDGET_BYTES,
  DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES,
} from "../context-catalog/catalog-health.js";

export const CONTEXT_DOCTOR_DEFAULTS = Object.freeze({
  context_total_soft_budget_bytes: DEFAULT_CONTEXT_TOTAL_SOFT_BUDGET_BYTES,
  context_total_warning_budget_bytes:
    DEFAULT_CONTEXT_TOTAL_WARNING_BUDGET_BYTES,
  on_demand_file_soft_budget_bytes: DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES,
  context_match_soft_budget_bytes: DEFAULT_CONTEXT_MATCH_SOFT_BUDGET_BYTES,
});

export interface ContextDoctorOptions {
  context_file_soft_budget_bytes?: number;
  context_total_soft_budget_bytes?: number;
  context_total_warning_budget_bytes?: number;
  on_demand_file_soft_budget_bytes?: number;
  context_match_soft_budget_bytes?: number;
}
