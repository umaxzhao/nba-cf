async function run() {
  const r = await fetch('http://localhost:5021/api/sources');
  const d = await r.json();
  console.log('Articles:', d.articles?.length, 'Images:', d.images?.length, 'Videos:', d.videos?.length, 'Games:', d.data?.games?.length);
}
run();
