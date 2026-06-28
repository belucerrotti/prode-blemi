# Prode Mundial 2026

## Idea general
Una app web donde varias personas pueden unirse a un grupo mediante un enlace, cargar sus predicciones para los partidos del Mundial 2026 y ver las predicciones del resto del grupo.

## Stack actual
- Frontend: React + Vite
- Backend: funciones serverless de Vercel
- Almacenamiento: archivo JSON local en el proyecto para la primera versión
- Deploy: Vercel

## Funcionalidades actuales
- Crear un grupo y obtener un link compartido
- Unirse a un grupo con un alias
- Cargar predicciones por partido
- Ver predicciones de otros participantes del mismo grupo
- Mostrar el ranking con puntos actuales
- Mostrar los partidos y su estado de cierre

## Estructura del proyecto
- `src/`: frontend React
- `api/`: endpoints serverless para Vercel
- `data/`: almacenamiento persistente de grupos en la primera versión

## Requisitos locales
- Node.js 18 o superior
- npm

## Ejecutar localmente
```bash
npm install
npm run dev
```

## Build de producción
```bash
npm run build
```

## Desplegar en Vercel
1. Subí este proyecto a GitHub.
2. Ingresá a Vercel y creá un nuevo proyecto desde ese repo.
3. Usá estas configuraciones:
   - Framework Preset: Vite
   - Root Directory: `/`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Agregá una variable de entorno:
   ```env
   VITE_API_BASE_URL=https://<tu-proyecto>.vercel.app
   ```
5. Hacé deploy.

## Nota importante
Esta versión usa almacenamiento en archivo para simplificar el MVP. Para una versión más robusta del mundial conviene migrar a una base de datos real como Supabase o Neon.
