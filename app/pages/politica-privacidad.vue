<template>
  <div class="container mx-auto px-4 py-32 max-w-4xl min-h-[70vh]">
    <!-- Back-to-home button -->
    <div class="mb-10">
      <NuxtLink
        to="/"
        class="inline-flex items-center text-neutral-400 hover:text-white transition-colors text-lg font-medium group"
      >
        <span class="mr-2 transform group-hover:-translate-x-1 transition-transform">←</span>
        Volver al inicio
      </NuxtLink>
    </div>
    <h1 class="text-5xl font-bold text-white mb-12 tracking-tight">Política de Privacidad</h1>

    <div class="text-neutral-300 text-lg leading-relaxed space-y-10">
      <section>
        <h2 class="text-2xl font-bold text-white mb-4">1. Responsable del Tratamiento</h2>
        <p>
          El responsable del tratamiento de los datos personales recogidos a través de este sitio
          web es Hnos. Peláez, con domicilio en Calle Juan de la Plaza 1, 3º B, 21007 Huelva, y
          correo electrónico de contacto: carpinteriahermanospelaez@gmail.com.
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-white mb-4">2. Finalidad del Tratamiento</h2>
        <p>
          Los datos personales que nos facilite a través de los canales de contacto (como WhatsApp o
          correo electrónico) serán utilizados exclusivamente para gestionar su solicitud de
          presupuesto, responder a sus consultas o establecer la relación comercial solicitada.
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-white mb-4">3. Conservación de los Datos</h2>
        <p>
          Los datos proporcionados se conservarán mientras se mantenga la relación comercial o
          durante los años necesarios para cumplir con las obligaciones legales.
        </p>
        <p class="mt-4">
          Las estadísticas de visitas de Umami (apartado 5) se borran a los 12 meses. Después pueden
          permanecer unos días más en las copias de seguridad.
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-white mb-4">4. Derechos del Usuario</h2>
        <p>
          Usted tiene derecho a obtener confirmación sobre si en Hnos. Peláez estamos tratando sus
          datos personales. Por tanto, tiene derecho a acceder a sus datos, rectificar los inexactos
          o solicitar su supresión cuando los datos ya no sean necesarios, dirigiéndose por escrito
          a la dirección postal o electrónica arriba indicada.
        </p>
        <p class="mt-4">
          Del mismo modo, puede oponerse al tratamiento de sus datos cuando se base en nuestro
          interés legítimo, como ocurre con las estadísticas de visitas de Umami.
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-white mb-4">5. Cookies y analítica web</h2>
        <p>
          Medimos las visitas a esta web con Umami, una herramienta de estadística que no utiliza
          cookies. Se carga siempre, también si usted rechaza las cookies, y se basa en nuestro
          interés legítimo en conocer el uso de la web. Registra las páginas visitadas, la web de
          procedencia, el idioma, el tamaño de pantalla, el tipo de dispositivo, el navegador, el
          sistema operativo y la ubicación aproximada, que se obtiene de la dirección IP. También
          registra si se pulsan los botones y enlaces de contacto (WhatsApp, teléfono y email), sin
          guardar el contenido de ningún mensaje. Umami no guarda la dirección IP: la combina con
          los datos del navegador y un valor que cambia cada mes para calcular un código por
          visitante, que sí guarda. Los datos se almacenan en el mismo servidor que aloja esta web y
          en sus copias de seguridad, y se usan únicamente con fines estadísticos.
        </p>
        <p class="mt-4">
          Solo con su consentimiento, utilizamos además Google Analytics 4 (Google LLC, que puede
          tratar datos fuera del Espacio Económico Europeo) con fines exclusivamente estadísticos.
          Sin su consentimiento, Google Analytics no se carga. No utilizamos publicidad
          personalizada. Puede aceptar, rechazar o cambiar su elección en cualquier momento desde el
          enlace "Configurar cookies" del pie de página. Más información en nuestra
          <NuxtLink to="/cookies" class="underline hover:text-white">Política de Cookies</NuxtLink>.
        </p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
usePageSeo({
  title: "Política de Privacidad | Hnos. Peláez",
  description: "Cómo trata Hnos. Peláez los datos personales recogidos a través de su sitio web.",
  path: "/politica-privacidad",
  noindex: true,
});
</script>
