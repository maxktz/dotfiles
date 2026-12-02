// Prototype harness. Copy next to proto-dock.js and use-proto.ts, rename, and fill in. Throwaway: delete the
// whole prototype folder once a version is picked.
import { createPrototype } from './proto-dock';
import { useProto } from './use-proto';
// import { BillingCard } from '@/components/BillingCard';   // the real, untouched component (for Before)

const on = { id: 'on', label: 'On' };
const off = { id: 'off', label: 'Off' };

const proto = createPrototype({
  id: 'billing-card',

  // Does this change UI that exists today? true: render the untouched original for 'before'. false: it's new.
  before: true,

  // The design being prototyped. First value = your recommended pick.
  options: [
    { id: 'layout', label: 'Layout', values: [{ id: 'compact', label: 'Compact' }, { id: 'detailed', label: 'Detailed' }] },
    { id: 'meters', label: 'Usage meters', values: [on, off], when: { option: 'layout', values: ['detailed'] } },
    { id: 'card', label: 'Card', group: 'Surface', values: [on, off] },
    { id: 'radius', label: 'Radius', group: 'Surface', range: { min: 0, max: 24, initial: 12 }, when: { option: 'card', values: ['on'] } },
  ],

  // What it is looked at in: fake data and conditions. Never design decisions.
  state: [
    { id: 'usage', label: 'Usage', values: [{ id: 'normal', label: 'Normal' }, { id: 'limit', label: 'Near limit' }, { id: 'empty', label: 'Empty' }] },
    { id: 'width', label: 'Container', values: [{ id: 'wide', label: 'Wide' }, { id: 'narrow', label: 'Narrow' }] },
  ],
});

const USAGE = { normal: 18_420, limit: 24_100, empty: 0 } as const;

export function Harness() {
  const version = useProto(proto, 'version');
  const usage = USAGE[useProto(proto, 'usage') as keyof typeof USAGE];
  const narrow = useProto(proto, 'width') === 'narrow';

  return (
    // Realistic surrounding context goes here: the page, siblings, a form.
    <div style={{ maxWidth: narrow ? 420 : 760 }}>
      {version === 'before' ? (
        // The real component, untouched, fed the same fake state.
        // <BillingCard usage={usage} />
        <div>original, usage {usage}</div>
      ) : (
        <After usage={usage} />
      )}
    </div>
  );
}

function After({ usage }: { usage: number }) {
  const layout = useProto(proto, 'layout');
  const card = useProto(proto, 'card') === 'on';
  const radius = useProto(proto, 'radius');
  const meters = useProto(proto, 'meters') === 'on';

  return (
    <div style={{ borderRadius: card ? `${radius}px` : 0, background: card ? 'rgba(128,128,128,.12)' : 'none' }}>
      {layout} · usage {usage} {layout === 'detailed' && meters ? '· meters' : null}
    </div>
  );
}
