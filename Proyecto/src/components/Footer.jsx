const REDES = [
  { nombre: 'WhatsApp', alt: 'WA', href: 'https://whatsapp.com', img: '/Imagenes/whatsapp.webp' },
  { nombre: 'Instagram', alt: 'IG', href: 'https://www.instagram.com/tecnocash_?rpxt=MWdlMnV4Mmc5bHhtcA==', img: '/Imagenes/instagram.avif' },
  { nombre: 'TikTok', alt: 'TT', href: 'https://www.tiktok.com/@tecnoflash.co?_r=1&_t=ZS-9BlPKBnz3B9', img: '/Imagenes/tiktok.jpg' },
];

const MAPA_URL =
  'https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469';


export default function Footer({
  redes = REDES,
  mapaUrl = MAPA_URL,
  comentariosHref = '/VisualizarComentarios',
  onExportarPoliticas,
  onExportarTerminos,
}) {
  return (
    <footer className="py-5 text-white">
      <div className="container">
        <div className="row g-4">
          {/* Redes sociales */}
          <div className="col-12 col-md-4">
            <h4 className="fw-bold mb-3 fs-6 text-uppercase">Síguenos</h4>
            <div className="d-flex flex-column gap-2">
              {redes.map((r) => (
                <a
                  key={r.nombre}
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline-light btn-sm text-start"
                >
                  <img src={r.img} height="40" className="me-2 rounded" alt={r.alt} /> {r.nombre}
                </a>
              ))}
            </div>
          </div>

          {/* Ubicación */}
          <div className="col-12 col-md-4">
            <h4 className="fw-bold mb-3 fs-6 text-uppercase">
              <i className="fa-solid fa-location-dot me-2 text-danger"></i>Ubicación
            </h4>
            <iframe
              src={mapaUrl}
              width="100%"
              height="160"
              className="rounded border-0"
              allowFullScreen=""
              loading="lazy"
              title="Tienda"
            ></iframe>
          </div>

          {/* Información y ayuda */}
          <div className="col-12 col-md-4 d-flex flex-column gap-2">
            <h4 className="fw-bold mb-3 fs-6 text-uppercase">Información y Ayuda</h4>
            <button className="btn btn-outline-light btn-sm text-start" onClick={onExportarPoliticas}>
              Exportar Políticas de privacidad PDF
            </button>
            <button className="btn btn-outline-light btn-sm text-start" onClick={onExportarTerminos}>
              Exportar Términos y condiciones PDF
            </button>
            <a href={comentariosHref} className="py-3 btn btn-outline-light btn-sm fw-bold text-start mt-2">
              Deja Tu Queja y Comentario
            </a>
          </div>
        </div>

        <div className="text-center text-white border-top border-secondary mt-4 pt-3 small">
          Derechos de autor: Tecno Cash
        </div>
      </div>
    </footer>
  );
}