import { EditorView } from '@codemirror/view';
import { Colors } from '../utils/colors';

const CHIP = {
  borderRadius: '7px',
  padding: '2px 7px',
  cursor: 'pointer',
  fontWeight: '500',
  boxDecorationBreak: 'clone',
  WebkitBoxDecorationBreak: 'clone',
};

/** Looks of the journal editor. A CodeMirror theme, so the phone's WebView and the web version draw the same. */
export const journalTheme = EditorView.theme(
  {
    '&': { height: '100%', backgroundColor: 'transparent', color: '#e9e9e9', fontSize: '16px' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: 'GoogleSans, Roboto, system-ui, sans-serif',
      lineHeight: '1.6',
      overflowX: 'hidden',
      overflowY: 'auto',
    },
    '.cm-content': { padding: '6px 16px 64px', caretColor: Colors.metadataBar[5] },
    '.cm-line': { padding: '1px 0' },
    '.cm-placeholder': { color: Colors.text.faint },
    // A line's time, in small gray at its end
    '.cm-line.jr-stamped': { display: 'flow-root' },
    '.jr-time': {
      float: 'right',
      marginLeft: '8px',
      fontSize: '12px',
      lineHeight: '25px',
      color: '#777',
      whiteSpace: 'nowrap',
      cursor: 'pointer',
    },
    // Where the lines under it were written, centered between two rules
    '.jr-place': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px',
      padding: '12px 6px 4px',
      fontSize: '12px',
      color: '#8a8a8a',
    },
    '.jr-place::before, .jr-place::after': { content: '""', flex: '1', height: '1px', backgroundColor: '#262626' },
    '.jr-place-button': {
      maxWidth: '85%',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      cursor: 'pointer',
    },
    '.jr-h1': { fontSize: '24px', fontWeight: '700', lineHeight: '1.35' },
    '.jr-h2': { fontSize: '20px', fontWeight: '700' },
    '.jr-h3': { fontSize: '17px', fontWeight: '700' },
    '.cm-line.jr-quote': { borderLeft: `3px solid ${Colors.text.dim}`, paddingLeft: '12px', color: '#bbb' },
    // The box or bullet hangs to the left of the wrapped lines
    '.cm-line.jr-item': { paddingLeft: '30px', textIndent: '-30px' },
    '.jr-item > *': { textIndent: '0' },
    // Indented lines: --jr-indent is set on the line by the editor
    '.cm-line.jr-indented': { paddingLeft: 'var(--jr-indent)', textIndent: 'calc(0px - var(--jr-indent))' },
    '.cm-line.jr-item.jr-indented': {
      paddingLeft: 'calc(30px + var(--jr-indent))',
      textIndent: 'calc(-30px - var(--jr-indent))',
    },
    '.jr-indent': { display: 'inline-block', width: 'var(--jr-indent)', textIndent: '0' },
    '.jr-mark': { color: Colors.text.faint, fontWeight: '400' },
    '.jr-bold': { fontWeight: '700', color: Colors.text.primary },
    '.jr-italic': { fontStyle: 'italic' },
    '.jr-strike': { textDecoration: 'line-through' },
    '.jr-code': {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '0.88em',
      backgroundColor: Colors.bg.input,
      borderRadius: '4px',
      padding: '1px 4px',
    },
    '.jr-done': { color: Colors.text.muted, textDecoration: 'line-through' },
    '.jr-bullet': { display: 'inline-block', width: '30px', textAlign: 'center', color: '#999' },
    '.jr-box': {
      display: 'inline-grid',
      placeItems: 'center',
      boxSizing: 'border-box',
      width: '22px',
      height: '22px',
      marginRight: '8px',
      borderRadius: '7px',
      border: '2px solid #666',
      verticalAlign: '-5px',
      cursor: 'pointer',
      position: 'relative',
    },
    // A bigger spot to tap than the box itself
    '.jr-box::after': { content: '""', position: 'absolute', inset: '-10px -9px -10px -14px' },
    '.jr-box.jr-on': { backgroundColor: Colors.type.desirable, borderColor: Colors.type.desirable },
    '.jr-box svg': {
      width: '15px',
      height: '15px',
      fill: 'none',
      stroke: '#000',
      strokeWidth: '3.4',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      visibility: 'hidden',
    },
    '.jr-box.jr-on svg': { visibility: 'visible' },
    '.jr-person': { ...CHIP, backgroundColor: '#3d2032', color: '#fbcfe3' },
    '.jr-task': { ...CHIP, backgroundColor: '#173524', color: '#bbf7d0' },
    '.jr-behavior': { ...CHIP, backgroundColor: '#392c0d', color: '#fde28e' },
    '.jr-gone': { backgroundColor: Colors.bg.input, color: '#999' },
    '.jr-tag': { fontSize: '12px', whiteSpace: 'nowrap', marginLeft: '2px' },
  },
  { dark: true },
);
