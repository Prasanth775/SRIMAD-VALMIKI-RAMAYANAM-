import fs from "fs";
import path from "path";
import type { SclAdapterResponse, SclCandidateAnalysis, SclModuleName, SclProvenanceRecord } from "./scl-provenance";

export function probeLocalSclModule(module: SclModuleName, sclRoot = process.env.SCL_LOCAL_ROOT || ""): SclProvenanceRecord {
  const ts = new Date().toISOString();
  if (!sclRoot || !fs.existsSync(sclRoot)) {
    return {
      module,
      executablePath: null,
      availability: "BLOCKED_NOT_BUILT",
      blockerReason: "SCL_LOCAL_ROOT is not configured or SCL is not built locally (requires Linux/WSL, OCaml, Zen, lttoolbox, Perl).",
      license: "GPL-2.0",
      isolatedExecutionOnly: true,
      timestamp: ts,
    };
  }

  const morphBin = path.join(sclRoot, "MT", "prog", "morph", "bin");
  if (module === "morph_bin" && !fs.existsSync(morphBin)) {
    return {
      module,
      executablePath: null,
      availability: "BLOCKED_NOT_BUILT",
      blockerReason: "morph_bin was removed from upstream git tracking and requires Linux build (lttoolbox + OCaml + Zen).",
      license: "GPL-2.0",
      isolatedExecutionOnly: true,
      timestamp: ts,
    };
  }

  return {
    module,
    executablePath: null,
    availability: "BLOCKED_MISSING_RUNTIME",
    blockerReason: "Local Windows host lacks Perl, lttoolbox (lt-proc), OCaml, and WSL runtime required by SCL executables.",
    license: "GPL-2.0",
    isolatedExecutionOnly: true,
    timestamp: ts,
  };
}

export function createBlockedSclResponse(
  sourceSanskrit: string,
  module: SclModuleName,
  sclRoot?: string
): SclAdapterResponse<SclCandidateAnalysis> {
  const provenance = probeLocalSclModule(module, sclRoot);
  return {
    sourceSanskrit,
    available: provenance.availability === "AVAILABLE_LOCAL",
    status: provenance.availability,
    blockerReason: provenance.blockerReason,
    candidates: [],
    provenance,
  };
}
