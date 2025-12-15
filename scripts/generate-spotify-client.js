import { mkdir, writeFile } from "fs/promises";

import openapi from "../openapi.json" assert { type: 'json' };
import { isGeneratorObject } from "util/types";
import { type } from "os";

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log('Generating Spotify client from OpenApi spec file...\n')
  await mkdir(targetDirectory, { recursive: true }); // Generate target directory

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    //console.log(typeSchema, typeName)
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {  
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getRefName(ref) {
  return ref.split("/").pop();
}

function getGeneratedCode(typeName, schema) {
  const imports = new Set();
  const generatedType = getGeneratedType(schema, imports);

  const importLines = [...imports]
    .filter(i => i !== typeName)
    .map(i => `import { ${i} } from "./${i}";`)
    .join("\n");

  return ` ${importLines} \n export type ${typeName} = ${generatedType};`.trim();
}


function getGeneratedType(schema, imports) {
  if (!schema) return "any";

  // $ref
  if (schema.$ref) {
    const refName = getRefName(schema.$ref);
    imports.add(refName);
    return refName;
  }

  // enum
  if (schema.enum) {
    return schema.enum.map(v => `"${v}"`).join(" | ");
  }

  // oneOf
  if (schema.oneOf) {
    return schema.oneOf
      .map(s => getGeneratedType(s, imports))
      .join(" | ");
  }

  // allOf
  if (schema.allOf) {
    return schema.allOf
      .map(s => getGeneratedType(s, imports))
      .join(" & ");
  }

  switch (schema.type) {
    case "number":
    case "integer":
      return "number";

    case "string":
      return "string";

    case "boolean":
      return "boolean";

    case "array":
      return getGeneratedArray(schema, imports);

    case "object":
      return getGeneratedObject(schema, imports);

    default:
      return "any";
  }
}

function getGeneratedObject(schema, imports) {
  if (!schema.properties) return "{}";

  const required = schema.required || [];
  const lines = [];

  for (const key in schema.properties) {
    const propSchema = schema.properties[key];
    const optional = required.includes(key) ? "" : "?";
    const propType = getGeneratedType(propSchema, imports);
    lines.push(`  ${key}${optional}: ${propType};`);
  }

  return `{\n${lines.join("\n")}\n}`;
}

function getGeneratedArray(schema, imports) {
  const itemType = getGeneratedType(schema.items, imports);

  if (itemType.includes("|")) {
    return `(${itemType})[]`;
  }

  return `${itemType}[]`;
}

generateSpotifyClient();