<script>
let { data } = $props();
</script>

<svelte:head>
  <title>{data.page.title}</title>
  {@html data.html}
</svelte:head>

<h1>{data.page.title}</h1>
<p>{data.page.description}</p>
<img src="/match.jpg" width="1200" height="630" alt={data.page.image.alt} />
