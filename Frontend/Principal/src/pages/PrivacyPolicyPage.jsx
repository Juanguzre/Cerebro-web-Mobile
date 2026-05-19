const LAST_UPDATED = '29 de abril de 2026'

const SECTIONS = [
  {
    title: '1. Introduccion',
    paragraphs: [
      'Esta Politica de Privacidad describe como Cerebro Uninorte recopila, utiliza, almacena y protege la informacion de los usuarios que utilizan la aplicacion movil y/o web Cerebro Uninorte y sus servicios relacionados.',
      'Al descargar, acceder o utilizar la Aplicacion, el Usuario acepta las practicas descritas en esta Politica de Privacidad.',
    ],
  },
  {
    title: '2. Informacion que podemos recopilar',
    paragraphs: [
      'Dependiendo del uso de la Aplicacion, Cerebro Uninorte puede recopilar las siguientes categorias de informacion:',
    ],
    groups: [
      {
        title: 'Informacion proporcionada por el Usuario',
        items: [
          'Alias o nombre de usuario',
          'Datos ingresados durante el registro o autenticacion',
          'Informacion enviada al contactar soporte o reportar problemas',
        ],
      },
      {
        title: 'Informacion recopilada automaticamente',
        items: [
          'Datos de navegacion y uso',
          'Estadisticas de juego y progreso',
          'Resultados de partidas, rankings, logros y metricas',
          'Informacion tecnica relacionada con errores, fallos o rendimiento',
        ],
      },
      {
        title: 'Informacion relacionada con el juego',
        items: [
          'Historial de partidas',
          'Nivel de experiencia',
          'Misiones, logros y recompensas',
          'Actividad competitiva y rankings PvP',
          'Participacion en torneos',
        ],
      },
    ],
  },
  {
    title: '3. Uso de la informacion',
    listItems: [
      'Proporcionar y operar la Aplicacion',
      'Permitir el acceso a funciones y partidas',
      'Gestionar cuentas de usuario',
      'Mantener rankings, logros y progreso',
      'Mejorar la experiencia del Usuario',
      'Detectar fraudes, abusos o actividades indebidas',
      'Corregir errores y optimizar el rendimiento',
      'Garantizar la seguridad e integridad de la plataforma',
      'Cumplir obligaciones legales',
    ],
  },
  {
    title: '4. Comparticion de informacion',
    paragraphs: [
      'Cerebro Uninorte no vende informacion personal de los usuarios.',
      'La informacion podra compartirse unicamente cuando sea necesario para:',
    ],
    listItems: [
      'Operar servicios tecnologicos asociados a la Aplicacion',
      'Cumplir obligaciones legales',
      'Proteger derechos, seguridad o integridad de la plataforma',
      'Investigar fraude, abuso o violaciones de los terminos de uso',
    ],
    closing:
      'Algunas funciones pueden involucrar servicios de terceros, los cuales pueden procesar informacion conforme a sus propias politicas de privacidad.',
  },
  {
    title: '5. Perfil publico y funciones competitivas',
    paragraphs: [
      'Algunas funciones de la Aplicacion pueden mostrar informacion visible para otros usuarios, incluyendo:',
    ],
    listItems: ['Alias', 'Nivel', 'Logros', 'Rankings', 'Estadisticas de desempeno'],
    closing:
      'El Usuario entiende que dicha informacion forma parte de la experiencia social y competitiva de la plataforma.',
  },
  {
    title: '6. Conservacion de datos',
    paragraphs: [
      'La informacion se conservara durante el tiempo necesario para:',
    ],
    listItems: [
      'Operar la Aplicacion',
      'Mantener cuentas activas',
      'Cumplir obligaciones legales',
      'Resolver disputas',
      'Hacer cumplir acuerdos y politicas',
    ],
    closing:
      'La Empresa podra eliminar o anonimizar informacion cuando deje de ser necesaria.',
  },
  {
    title: '7. Seguridad',
    paragraphs: [
      'Cerebro Uninorte adopta medidas razonables de seguridad tecnicas y organizativas para proteger la informacion contra accesos no autorizados, perdida, alteracion o divulgacion indebida.',
      'Sin embargo, ningun sistema puede garantizar seguridad absoluta.',
    ],
  },
  {
    title: '8. Menores de edad',
    paragraphs: [
      'Si el Usuario es menor de edad, debera utilizar la Aplicacion bajo autorizacion y supervision de su representante legal cuando asi lo exija la legislacion aplicable.',
    ],
  },
  {
    title: '9. Eliminacion de cuenta',
    paragraphs: [
      'La Aplicacion y/o la version web pueden incluir un boton o funcion especifica para eliminar la cuenta directamente desde la plataforma.',
      'La eliminacion de ciertos datos podra estar sujeta a obligaciones legales, tecnicas o de seguridad aplicables.',
    ],
  },
  {
    title: '10. Cambios a esta Politica',
    paragraphs: [
      'Cerebro Uninorte podra modificar esta Politica de Privacidad en cualquier momento.',
      'Las modificaciones entraran en vigor desde su publicacion en la Aplicacion o en el sitio web correspondiente.',
      'El uso continuado de la Aplicacion despues de una actualizacion implica la aceptacion de la version modificada.',
    ],
  },
  {
    title: '11. Contacto',
    paragraphs: [
      'Para consultas relacionadas con privacidad, datos personales o esta Politica de Privacidad, el canal oficial de contacto es:',
    ],
    contactLink: 'https://www.instagram.com/cerebro.uninorte',
  },
]

function PrivacyPolicyPage() {
  return (
    <main className="legal-page">
      <section className="legal-page-header">
        <p className="section-kicker">Documento publico</p>
        <h1>Politica de Privacidad</h1>
        <p className="legal-page-copy">Cerebro Uninorte</p>
        <p className="legal-page-updated">Ultima actualizacion: {LAST_UPDATED}</p>
      </section>

      <article className="board-card legal-card">
        {SECTIONS.map((section) => (
          <section key={section.title} className="legal-section">
            <h2>{section.title}</h2>
            {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.groups?.map((group) => (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
            {section.listItems?.length ? (
              <ul>
                {section.listItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
            {section.closing ? <p>{section.closing}</p> : null}
            {section.contactLink ? (
              <p>
                Instagram:{' '}
                <a href={section.contactLink} target="_blank" rel="noreferrer">
                  {section.contactLink}
                </a>
              </p>
            ) : null}
          </section>
        ))}
      </article>
    </main>
  )
}

export default PrivacyPolicyPage
