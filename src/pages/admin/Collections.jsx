import RowsEditor from './RowsEditor.jsx';

// A collection's color is a brand swatch (a CSS token in styles.css), shown as the catalog filter chip.
const SWATCHES = [
  ['ivory', 'Ivory'], ['periwinkle', 'Light blue'], ['petal', 'Rose'], ['butter', 'Wasabi'],
  ['persimmon', 'French blue'], ['lilac', 'Rose tint'], ['mint', 'Wasabi tint']
];
const colorOpts = [{ value: '', label: '—' }, ...SWATCHES.map(([value, label]) => ({ value, label }))];

export default function Collections() {
  return (
    <RowsEditor table="collections" title="Collections" hint="Collections group products in the catalog filter."
      blank={{ id: '', name: { en: '', hy: '' }, color: null }}
      columns={[
        { key: 'name.en', label: 'Name (EN)' },
        { key: 'name.hy', label: 'Name (HY)' },
        { key: 'color', label: 'Color', type: 'select', options: colorOpts },
        { key: 'sort', label: 'Order', type: 'number' }
      ]} />
  );
}
