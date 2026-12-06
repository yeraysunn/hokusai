# Reservas con Telegram + Tarjeta de puntos · HOKUSAI

## Estado (15-11-2026)
- /reservar público = sistema de WhatsApp de siempre.
- Reservas por Telegram: PRIVADAS en /reservar-telegram (RESERVAS_ACTIVA = "0").
- Tarjeta de puntos: PRIVADA en /fidelidad (FIDELIDAD_ACTIVA = "0").
- Para verlas: abrir una vez /reservar-telegram?preview=CLAVE (CLAVE en .secretos.local).
- Lanzar reservas Telegram: RESERVAS_ACTIVA = "1" y copiar Reservar-telegram.dc.html sobre Reservar.dc.html.

## Cómo funciona
- **/reservar** → el cliente elige día, hora y personas → se guarda en D1 → llega al grupo de Telegram con ✅ Confirmar / ❌ Rechazar → el cliente recibe un email y tiene `/reserva/?t=…` para ver o cancelar.
- **Bot** (solo personal): `/hoy`, `/manana`, `/dia 2026-12-24`, `/id`, `/ayuda`.
- **/fidelidad** (PRIVADA hasta la señal) → registro → tarjeta anime con QR en `/fidelidad/tarjeta/?t=…`.
  Al pagar, el camarero escanea el QR con la cámara del móvil → se abre el bot con la tarjeta → ➕ Sumar compra (escribe el importe) o 🎁 Canjear. `/puntos HK-XXXXXX 45,90` como atajo, `/deshacer` para corregir.
- Premios, rangos y puntos por cada 10 €: `functions/_lib.js` (PREMIOS, RANGOS, PUNTOS_POR_10).

## Puesta en marcha (una vez)
1. Bot: en Telegram habla con @BotFather → /newbot → guarda el token y el usuario del bot.
2. Crea un grupo "Reservas Hokusai", añade el bot.
3. Base de datos:
   npx wrangler login
   npx wrangler d1 create hokusai          → copia el id en wrangler.toml
   npx wrangler d1 execute hokusai --remote --file=schema.sql
4. Secretos (en el proyecto de Cloudflare Pages):
   npx wrangler pages secret put TELEGRAM_BOT_TOKEN
   npx wrangler pages secret put TELEGRAM_WEBHOOK_SECRET   (texto largo aleatorio)
   npx wrangler pages secret put BOT_USERNAME
   npx wrangler pages secret put RESEND_API_KEY
   npx wrangler pages secret put MAIL_FROM                 (ej: HOKUSAI <reservas@hokusaisalou.com>)
   npx wrangler pages secret put FIDELIDAD_PREVIEW_KEY     (clave para verla en privado)
5. Despliega (npx wrangler pages deploy) y abre una vez:
   https://hokusaisalou.com/api/telegram/setup?key=TU_WEBHOOK_SECRET
6. Escribe /id en el grupo y en privado al bot → guarda TELEGRAM_CHAT_ID (grupo) y TELEGRAM_STAFF_IDS (ids del personal, con comas). Vuelve a desplegar.

## Ver la tarjeta antes de lanzarla
https://hokusaisalou.com/fidelidad/?preview=TU_FIDELIDAD_PREVIEW_KEY  (queda guardado 30 días en ese navegador)

## Lanzar la tarjeta (la señal)
En wrangler.toml: FIDELIDAD_ACTIVA = "1" → desplegar. Después enlazarla desde la home.

# Pedidos online: para recoger y a domicilio (2-12-2026)

## Estado
- /pedir está ABIERTO AL PÚBLICO desde el 2-12-2026 (PEDIDOS_ACTIVA = "1"), enlazado desde la portada (cabecera, portada principal, sección de carta y barra inferior) y desde la carta.
- Panel: /admin/pedidos/ y /admin/impresora/.
- Cerrarlo otra vez: PEDIDOS_ACTIVA = "0" en wrangler.toml → desplegar (al público le da 404; se sigue viendo con /pedir/?preview=CLAVE). Para un cierre de un día basta el botón «Pausar pedidos hoy» del panel.

## Cómo funciona
- **/pedir** → el cliente elige a domicilio (buscador de direcciones de Salou y Vilafortuny) o recoger → carta con carrito → datos, hora y pago al recibir → confirma → `/pedir/pedido/?t=…` para seguirlo o cancelarlo mientras está pendiente.
- El pedido llega al grupo de Telegram con botones: ✅ en 15/20/30/45 min (20/30/40 a domicilio: 40 min es el máximo que se promete al cliente) o «Aceptar para las HH:MM», ❌ Rechazar, 🥡 Listo / 🛵 Sale a reparto, ✔️ Entregado, ↩ Deshacer, 🖨 Reimprimir. Comando `/pedidos`.
- Lo mismo desde **/admin/pedidos/**, más ⏸ pausar los pedidos de hoy.
- El cliente recibe email al aceptar (con la hora), al rechazar y cuando está listo / sale a reparto.
- Carta y precios: platos con precio en `precios-data.js` (la misma fuente que la carta de papel) + postres (sin helados) + refrescos de `bebidas-data.js`. Respeta «agotado hoy», oculto, nombre y precio del panel de la carta.
- Reglas en wrangler.toml: PEDIDO_MINIMO, PEDIDO_ENVIO, PEDIDO_ENVIO_GRATIS y PEDIDO_DESCUENTO_RECOGER (10 % de descuento si se recoge en el local; a domicilio no hay descuento). Horario, minutos de preparación y zona: arriba de `functions/_pedidos.js`.
- Zonas de reparto y pedido mínimo a domicilio (2-12-2026): Salou 15 € (PEDIDO_MINIMO) · Xalets y Mirador de Salou 40 € · Vilafortuny (Cambrils, con Mas d'en Bosch) 40 € · Capellans y Cap Salou 50 € · el resto de Cambrils y La Pineda no se reparten. Los polígonos y los mínimos son `ZONAS`, arriba de `functions/_pedidos.js`; la página los recibe de `/api/pedidos/info` y el buscador (`/api/pedidos/direccion`) devuelve cada portal con su zona. Mapa: https://claude.ai/artifact/TJ2C7sm1dHcGV12Lqyhkqm (se rehace con lo que hay en `scraps/mapa-reparto/`).

## Impresora de tickets (Xprinter por USB en el TPV con Windows)
- Cada pedido entra en una cola; el programa `impresora/hokusai-impresora.ps1` del TPV la consulta cada 5 s y manda el ticket a la Xprinter en ESC/POS, sin diálogos.
- Instalación paso a paso: /admin/impresora/ (descargar el zip, doble clic en Hokusai-impresora.bat, pegar IMPRESORA_KEY, elegir impresora y papel).
- Si un cliente cancela un pedido cuyo ticket ya salió, sale otro ticket marcado ANULADO.
- (Opcional) TELEGRAM_PEDIDOS_CHAT_ID para que los pedidos vayan a un grupo distinto del de reservas.
