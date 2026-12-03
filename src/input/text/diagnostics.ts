import type { Diagnostic } from '@codemirror/lint'
import type { Text } from '@codemirror/state'
import type { ParseIssue } from '../../core/formats/shared.ts'

/** Đổi lỗi (dòng, cột) của parser thành vùng gạch chân trong CodeMirror, phủ hết token bị lỗi. */
export function issueToDiagnostic(doc: Text, issue: ParseIssue): Diagnostic {
  const lineNo = Math.max(1, Math.min(issue.line, doc.lines))
  const line = doc.line(lineNo)
  const from = issue.line > doc.lines ? doc.length : Math.min(line.from + issue.column - 1, line.to)
  let to = from
  while (to < line.to && !/[\s,;]/.test(doc.sliceString(to, to + 1))) to++
  if (to === from) to = Math.min(from + 1, doc.length)
  return {
    from,
    to,
    severity: issue.severity,
    message: issue.hint ? `${issue.message}. ${issue.hint}` : issue.message,
  }
}
