/** Abre o WhatsApp com o texto pronto; a pessoa escolhe o grupo lá. */
export function enviarWhatsApp(texto: string) {
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
}
