import { useState } from 'react';
import { Dialog } from '@/components/personal/ui';
import { CreatePostForm } from '@/components/social/create-post';

export function RegisterActivity({ close, saved, initialDate }: { close: () => void; saved: () => void; initialDate?: string }) {
  const [busy, setBusy] = useState(false);
  return <Dialog title="Registrar atividade" onClose={() => { if (!busy) close(); }} closeOnBackdrop>
    <CreatePostForm embedded initialDate={initialDate} defaultShare={false} onBusyChange={setBusy} onSubmitted={() => { saved(); close(); }} />
  </Dialog>;
}
