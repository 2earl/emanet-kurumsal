import { icon } from './icons';

/**
 * The 2earl file picker (2EARL_THEME.md → File picker). One button stands in for the browser's
 * file control, which reads "Choose File" in English whatever the page's language. app.js shows
 * what was chosen (a photo drawn small, otherwise the file's type, name and size), checks size and
 * count before anything is sent, turns the button into "Choose another file", and only then shows
 * the form's submit (marked data-picker-submit). Without the script the button still opens the
 * chooser and the submit is always there.
 *
 * Text here is English for the page's catalog; `label` and `hint` are HTML the caller made safe.
 */
export function picker(o: {
  kind: 'file' | 'document' | 'files';
  id: string;
  name: string;
  label: string;
  button: string;
  accept: string;
  maxBytes: number;
  maxFiles?: number;
  required?: boolean;
  hint?: string;
}): string {
  const required = o.required ?? o.kind !== 'files';
  const input = [
    `type="file" name="${o.name}" accept="${o.accept}"`,
    o.kind === 'files' ? 'multiple' : '',
    required ? 'required' : '',
    `aria-labelledby="${o.id} ${o.id}-pick"`,
  ]
    .filter(Boolean)
    .join(' ');
  return `<div class="picker" data-picker="${o.kind}" data-max-bytes="${String(o.maxBytes)}"${o.maxFiles ? ` data-max-files="${String(o.maxFiles)}"` : ''}>
    <span class="label" id="${o.id}">${o.label}</span>
    <ul class="picked" data-picked hidden translate="no"></ul>
    <label class="camera"><input ${input}><span class="button${required ? '' : ' secondary'}" id="${o.id}-pick" data-pick>${icon('upload')}<span>${o.button}</span></span></label>
    ${o.hint ? `<span class="hint">${o.hint}</span>` : ''}
  </div>`;
}
