import * as cheerio from 'cheerio';

export function parseCatalogue(html, pageUrl) {
  const $ = cheerio.load(html);
  const links = [];
  $('article.product_pod h3 a').each((_, element) => {
    const href = $(element).attr('href');
    if (href) links.push(new URL(href, pageUrl).href);
  });
  const nextHref = $('li.next a').attr('href');
  return {
    bookUrls: [...new Set(links)],
    nextUrl: nextHref ? new URL(nextHref, pageUrl).href : null
  };
}

export function parseBook(html, productUrl, sourcePage) {
  const $ = cheerio.load(html);
  const product = $('article.product_page');
  const title = product.find('h1').first().text().trim();
  const priceText = product.find('.price_color').first().text().trim();
  const availabilityText = product.find('.availability').first().text().replace(/\s+/g, ' ').trim();
  const ratingClass = product.find('.star-rating').first().attr('class') || '';
  const ratingText = ratingClass.split(/\s+/).find(value =>
    ['One', 'Two', 'Three', 'Four', 'Five'].includes(value)
  ) || 'Unknown';
  const descriptionNode = $('#product_description').next('p');
  const description = descriptionNode.length ? descriptionNode.text().trim() : null;

  return {
    title,
    product_url: productUrl,
    price_text: priceText,
    availability_text: availabilityText,
    rating_text: ratingText,
    description: description || null,
    source_page: sourcePage,
    fetched_at: new Date().toISOString()
  };
}
