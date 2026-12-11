# Integración MQTT LlService

Copiar get/ sobre la carpeta original del componente (conservar su ruta). Copiar services/ll.service.ts a src/app/services/ll.service.ts.
Desde la raíz Angular ejecutar `npm install mqtt@4.3.7` si no existe ya una versión compatible de mqtt. Se eligió MQTT.js 4 para compatibilidad con proyectos Angular antiguos; no se recibió package.json ni tsconfig. Si ya usa MQTT.js, verificar antes de cambiar la versión. Ejecutar `npx ng build`.

WSS: wss://trigger.inbemetal.com/mqtt. Los dos publicadores deben emitir arrays JSON completos con retain y QoS 1. El servicio no publica. CcoService permanece HTTP. El botón actualizar vuelve a suscribir ambos topics y recarga el catálogo; no ejecuta Python. Se conserva la última instantánea en memoria durante desconexiones; el indicador MQTT muestra el estado. Al salir se libera la conexión y al regresar se vuelve a suscribir. Los plazos de ubicación se recalculan cada minuto.

Advertencia: las credenciales actuales tcn2 tienen permisos readwrite. El navegador puede exponerlas. Para producción crear un usuario exclusivamente read en ambos topics y sustituir credenciales en ll.service.ts; no modificar los permisos del publicador. Los 60 últimos registros globales por tabla pueden excluir el último movimiento de algún contenedor; se conserva el comportamiento original SAI por defecto, que no implica ubicación confirmada. Para equivalencia completa con consultas históricas, publicar el último registro por contenedor o aumentar cobertura. Se preservó el cruce original por item.id, data.name y data.id_cco; no se recibió el catálogo CCO para validar equivalencia de identificadores.

No se recibió el proyecto completo, por lo que no se pudo ejecutar compilación Angular ni pruebas contra el broker. No se modifican los servicios HTTP originales ni los scripts Python.
