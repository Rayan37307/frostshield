import { Phone, Siren } from 'lucide-react';

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export function CareCall({ phone }: { phone: string }) {
  if (!/\d/.test(phone)) return null;
  return (
    <a href={telHref(phone)} className="btn-ink">
      <Phone className="h-5 w-5" aria-hidden /> Call my care team
    </a>
  );
}

export default function Emergency({ phone }: { phone: string }) {
  return (
    <div role="alert" className="rounded-3xl border-2 border-[#B3261E] bg-[#FDECEA] p-5 text-[#5F120D]">
      <p className="flex items-center gap-2 text-xl font-bold"><Siren className="h-6 w-6" aria-hidden /> Get emergency help now</p>
      <p className="mt-2">
        Call your local emergency number (911 in the US and Canada, 112 in the EU, 999 in the UK) if it is hard to
        breathe or swallow. Say you are on oxaliplatin chemotherapy.
      </p>
      <p className="mt-2">Cold can make the throat feel tight, and that often passes. It can also be an allergic reaction. Do not wait to find out which.</p>
      <div className="mt-4 empty:hidden"><CareCall phone={phone} /></div>
    </div>
  );
}
