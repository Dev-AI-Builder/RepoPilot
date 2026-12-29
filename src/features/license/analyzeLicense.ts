import type { CheckResult, LicenseSummary } from '../../types/analysis';
import type { GitHubRepo } from '../../types/github';

const HEURISTIC_PATTERNS: Array<{ spdxId: string; name: string; regex: RegExp }> = [
  { spdxId: 'MIT', name: 'MIT License', regex: /permission is hereby granted,\s*free of charge/i },
  {
    spdxId: 'Apache-2.0',
    name: 'Apache License 2.0',
    regex: /apache license[\s\S]{0,40}version 2\.0/i,
  },
  {
    spdxId: 'GPL-3.0',
    name: 'GNU General Public License v3.0',
    regex: /gnu general public license[\s\S]{0,60}version 3/i,
  },
  {
    spdxId: 'GPL-2.0',
    name: 'GNU General Public License v2.0',
    regex: /gnu general public license[\s\S]{0,60}version 2/i,
  },
  {
    spdxId: 'LGPL-3.0',
    name: 'GNU Lesser General Public License v3.0',
    regex: /gnu lesser general public license[\s\S]{0,60}version 3/i,
  },
  {
    spdxId: 'BSD-3-Clause',
    name: 'BSD 3-Clause License',
    regex: /neither the name of[\s\S]{0,120}nor the names of its contributors/i,
  },
  {
    spdxId: 'BSD-2-Clause',
    name: 'BSD 2-Clause License',
    regex:
      /redistribution and use in source and binary forms[\s\S]{0,160}redistributions in binary form/i,
  },
  {
    spdxId: 'ISC',
    name: 'ISC License',
    regex:
      /permission to use,\s*copy,\s*modify,\s*and\/or distribute this software for any purpose/i,
  },
  {
    spdxId: 'MPL-2.0',
    name: 'Mozilla Public License 2.0',
    regex: /mozilla public license[\s\S]{0,40}version 2\.0/i,
  },
  {
    spdxId: 'Unlicense',
    name: 'The Unlicense',
    regex: /this is free and unencumbered software released into the public domain/i,
  },
  {
    spdxId: 'AGPL-3.0',
    name: 'GNU Affero General Public License v3.0',
    regex: /gnu affero general public license[\s\S]{0,60}version 3/i,
  },
];

export function analyzeLicense(
  repo: GitHubRepo,
  licenseFilePath: string | null,
  licenseFileText: string | null,
): { summary: LicenseSummary; checks: CheckResult[] } {
  const apiLicense = repo.license;
  const apiSpdx =
    apiLicense?.spdx_id && apiLicense.spdx_id !== 'NOASSERTION' ? apiLicense.spdx_id : null;

  let summary: LicenseSummary;

  if (apiSpdx && apiLicense) {
    summary = {
      status: 'recognized',
      spdxId: apiSpdx,
      name: apiLicense.name,
      filePath: licenseFilePath,
      source: 'github-api',
      note: `GitHub recognized ${apiLicense.name} (${apiSpdx}). Always verify that the license text matches your intended terms.`,
    };
  } else if (licenseFileText) {
    const matched = HEURISTIC_PATTERNS.filter((p) => p.regex.test(licenseFileText));
    if (matched.length === 1 && matched[0]) {
      summary = {
        status: 'recognized',
        spdxId: matched[0].spdxId,
        name: matched[0].name,
        filePath: licenseFilePath,
        source: 'heuristic',
        note: `Matched ${matched[0].name} text heuristically because GitHub returned NOASSERTION. Confirm the exact license terms manually.`,
      };
    } else if (matched.length > 1) {
      summary = {
        status: 'ambiguous',
        spdxId: null,
        name: matched.map((m) => m.spdxId).join(' / '),
        filePath: licenseFilePath,
        source: 'heuristic',
        note: 'Multiple license patterns detected (possible dual-licensing or custom wording). Clarify the license terms explicitly.',
      };
    } else {
      summary = {
        status: 'ambiguous',
        spdxId: null,
        name: apiLicense?.name ?? 'Custom or unrecognized license',
        filePath: licenseFilePath,
        source: 'heuristic',
        note: 'A license file exists, but it does not cleanly match a standard SPDX identifier. Review it manually before reuse.',
      };
    }
  } else if (licenseFilePath) {
    summary = {
      status: 'ambiguous',
      spdxId: null,
      name: apiLicense?.name ?? 'Unrecognized license',
      filePath: licenseFilePath,
      source: 'github-api',
      note: 'A license file exists, but GitHub could not confidently map it to a standard SPDX identifier (NOASSERTION).',
    };
  } else {
    summary = {
      status: 'missing',
      spdxId: null,
      name: null,
      filePath: null,
      source: 'none',
      note: 'No LICENSE file found. Without a license, default copyright laws apply — RepoPilot never assigns a license automatically.',
    };
  }

  const checks: CheckResult[] = [];

  if (licenseFilePath) {
    checks.push({
      id: 'license-file',
      category: 'licensing',
      title: 'LICENSE file present',
      status: 'pass',
      maxPoints: 6,
      earnedPoints: 6,
      summary: `Found ${licenseFilePath}.`,
      reason: 'Including a dedicated license file clearly communicates usage permissions.',
      evidence: licenseFilePath,
    });
  } else {
    checks.push({
      id: 'license-file',
      category: 'licensing',
      title: 'LICENSE file present',
      status: 'fail',
      maxPoints: 6,
      earnedPoints: 0,
      summary: 'No LICENSE file found in the repository root.',
      reason:
        'Without a license, others generally cannot legally copy, modify, or distribute the code. Choose a license appropriate for your project.',
      docUrl: 'https://choosealicense.com/',
    });
  }

  if (summary.status === 'recognized') {
    checks.push({
      id: 'license-recognized',
      category: 'licensing',
      title: 'Recognized license identifier',
      status: 'pass',
      maxPoints: 9,
      earnedPoints: 9,
      summary: `${summary.name} (${summary.spdxId}).`,
      reason: summary.note,
      evidence:
        summary.source === 'github-api'
          ? 'Source: GitHub SPDX detector'
          : 'Source: License header heuristic',
    });
  } else if (summary.status === 'ambiguous') {
    checks.push({
      id: 'license-recognized',
      category: 'licensing',
      title: 'Recognized license identifier',
      status: 'warn',
      maxPoints: 9,
      earnedPoints: 4,
      summary: 'License file is ambiguous or custom.',
      reason: summary.note,
      docUrl: 'https://spdx.org/licenses/',
    });
  } else {
    checks.push({
      id: 'license-recognized',
      category: 'licensing',
      title: 'Recognized license identifier',
      status: 'fail',
      maxPoints: 9,
      earnedPoints: 0,
      summary: 'No recognized license detected.',
      reason:
        'Select an appropriate open-source or proprietary license statement yourself — RepoPilot does not auto-assign licenses.',
      docUrl: 'https://choosealicense.com/',
    });
  }

  return { summary, checks };
}
