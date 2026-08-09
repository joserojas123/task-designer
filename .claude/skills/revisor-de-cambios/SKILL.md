---
name: revisor-de-cambios
description: Resume en español los cambios pendientes (git diff) en task-designer y propone un mensaje de commit corto con el mismo estilo del historial del repo. Actívala cuando el usuario diga cosas como "revisa mis cambios", "dame la descripción para el commit", "¿qué cambié?" — y también de forma proactiva, sin que lo pidan, justo después de terminar cualquier modificación de código en este repositorio, antes de reportar la tarea como lista.
---

# Revisor de cambios (task-designer)

Describe qué cambió y propone el mensaje de commit. No es una revisión de
calidad ni busca bugs — solo traduce el diff a una descripción legible y a
un mensaje de commit, en el estilo real de este repo.

## 1. Reunir el diff

```bash
git status --short
git diff
git diff --staged
```

Si el usuario mencionó archivos o una zona del código en particular, enfoca
el resumen ahí; si no dijo nada, cubre todo lo que aparezca modificado.

## 2. Resumir los cambios

En español, breve, agrupando por archivo o por concepto si varios archivos
forman un solo cambio coherente (por ejemplo, un fix que toca `engine.ts` y
su caller en `useTaskDesigner.ts` es un solo punto, no dos). Describe qué
cambió y, cuando no sea obvio del código, por qué — no repitas el diff línea
por línea.

## 3. Proponer el mensaje de commit

Formato, según el estilo real del historial de este repo (`git log --oneline`):

- Una línea corta, en modo imperativo, en español, sin punto final. Ejemplo:
  `Corregir solapamiento de tareas al agrandar un contenedor con el asa de resize`.
- Sin prefijos de Conventional Commits (`feat:`, `fix:`) — este repo no los usa.
- Si el cambio tiene un "por qué" no obvio (un bug sutil, una decisión de
  diseño), añade un cuerpo breve después de una línea vacía explicando esa
  razón — no repitas lo que ya dice el diff.
- No ejecutes `git commit` a menos que el usuario lo pida explícitamente en
  el mismo turno. Esta skill prepara la descripción; comitear es una acción
  del usuario o un paso separado.

## Activación proactiva

Después de terminar cualquier modificación de código en este repositorio
(no solo cuando el usuario lo pide con esas palabras), resume el cambio y
propone el mensaje de commit antes de decir que la tarea está lista.
