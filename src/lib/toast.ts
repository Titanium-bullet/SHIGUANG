export type ToastMsg = { id: number; text: string };

type Listener = (t: ToastMsg) => void;

const listeners = new Set<Listener>();
let id = 0;

export function toast(text: string) {
  const msg: ToastMsg = { id: ++id, text };
  listeners.forEach((l) => l(msg));
}

export function onToast(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`已复制 ${text}`);
    return true;
  } catch {
    toast("复制失败，请手动选择");
    return false;
  }
}
