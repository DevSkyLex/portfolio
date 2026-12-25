/**
 * Type DiagramKindId
 * @type DiagramKindId
 *
 * @description
 * Kind of diagram that the editor offers: the architecture of the site (D40), or one of the kinds of Mermaid that the
 * site draws well in both themes.
 */
export type DiagramKindId =
  | 'architecture'
  | 'flowchart'
  | 'sequence'
  | 'state'
  | 'er'
  | 'class'
  | 'mindmap'
  | 'git'
  | 'timeline'
  | 'gantt'
  | 'kanban'
  | 'xychart'
  | 'pie'
  | 'quadrant'
  | 'sankey';
