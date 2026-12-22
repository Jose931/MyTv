import logo from '../../../assets/logo/mytv-logo-dark-transparent.png';

/**
 * Logotipo de MyTv (icono + «MyTv») sin recuadro. Con `seal`, el sello pequeño de Inicio (spec 009).
 * «MyTv» es la marca y se escribe igual en los dos idiomas: sin `t()`. No hace nada al pulsarlo.
 */
export function Logo({ seal }: { seal?: boolean }) {
  if (seal) {
    return <img class="topbar-seal" src={logo} alt="" aria-hidden="true" />;
  }
  return (
    <h1 class="logo">
      <img class="logo-img" src={logo} alt="MyTv" />
    </h1>
  );
}
