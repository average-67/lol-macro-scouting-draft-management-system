import { defineConfig } from 'orval'

export default defineConfig({
  api: {
    input: {
      target: '../contract/openapi.json',
      override: {
        transformer: (spec) => {
          const { Record: record, ...schemas } = spec.components?.schemas ?? {}
          const renamed = {
            ...spec,
            components: { ...spec.components, schemas: { ...schemas, TeamRecord: record } },
          }
          return JSON.parse(
            JSON.stringify(renamed).replaceAll(
              '"#/components/schemas/Record"',
              '"#/components/schemas/TeamRecord"',
            ),
          )
        },
      },
    },
    output: {
      target: 'src/api/generated.ts',
      client: 'react-query',
      mode: 'single',
      urlEncodeParameters: true,
    },
  },
})
