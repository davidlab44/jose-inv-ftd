# Project Resources — Ionic / Angular

Copiar la carpeta project-resources a src/app/components/.
Importar ProjectResourcesModule en el módulo de la página que lo utilizará:

```ts
import { ProjectResourcesModule } from 'src/app/components/project-resources/project-resources.module';
// Agregar ProjectResourcesModule al array imports del NgModule existente.
```

En el HTML de la página:

```html
<app-project-resources></app-project-resources>
```

Los nombres se editan directamente. Los porcentajes se redistribuyen proporcionalmente entre las otras dos variables; si ambas son cero, se reparte por mitades. El redondeo se compensa en la última variable. Restablecer recupera nombres y porcentajes iniciales. Estado local en memoria, sin backend ni persistencia. Usa ionInput para cambios en vivo en versiones Ionic que lo soportan e ionChange como respaldo. No se modifican rutas ni módulos existentes. Verificar compilación con la versión instalada del proyecto.
