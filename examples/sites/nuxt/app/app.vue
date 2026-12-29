<script setup>
import { preview } from 'linkylib';
import { article } from '../../page.mjs';

const page = article(useRuntimeConfig().public.siteUrl);
const { tags } = preview(page);
const attributes = (name) => tags.filter(({ tag }) => tag === name).map((tag) => tag.attributes);

useHead({
  htmlAttrs: { lang: 'en' },
  title: page.title,
  meta: attributes('meta'),
  link: attributes('link'),
  script: tags
    .filter(({ tag }) => tag === 'script')
    .map((tag) => ({ ...tag.attributes, innerHTML: tag.content.replaceAll('<', '\\u003c') })),
});
</script>

<template>
  <h1>{{ page.title }}</h1>
  <p>{{ page.description }}</p>
  <img src="/match.jpg" width="1200" height="630" :alt="page.image.alt" />
</template>
