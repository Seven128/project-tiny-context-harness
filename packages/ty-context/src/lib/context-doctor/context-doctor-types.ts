import {
  DEFAULT_CONTEXT_FILE_SOFT_BUDGET_BYTES,
  DEFAULT_CONTEXT_TOTAL_SOFT_BUDGET_BYTES,
} from "../context-default-footprint.js";

export const CONTEXT_DOCTOR_DEFAULTS = Object.freeze({
  context_file_soft_budget_bytes: DEFAULT_CONTEXT_FILE_SOFT_BUDGET_BYTES,
  context_total_soft_budget_bytes: DEFAULT_CONTEXT_TOTAL_SOFT_BUDGET_BYTES,
});

export interface ContextDoctorOptions {
  context_file_soft_budget_bytes?: number;
  context_total_soft_budget_bytes?: number;
}
