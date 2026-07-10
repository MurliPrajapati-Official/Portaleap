import json

file_path = r'f:\MURLI\Biel_co\src\seoData.json'
with open(file_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

# Update keywords for each page
updates = {
    '/auditor': 'Bielco, website cost estimator, website pricing calculator, custom website development cost, web design quote, website audit tool',
    '/': 'Bielco, digital agency india, custom website development company, website design agency, digital marketing services, custom web development',
    '/about': 'Bielco about, digital agency founders, custom website developers india, digital marketing team, web development agency',
    '/services': 'Bielco services, custom web development services, landing page design, performance google ads, social media growth',
    '/contact': 'contact Bielco, digital agency contact, web development quote, google ads consultation',
    '/website-development': 'custom website development services india, shopify store development, custom react websites, wordpress developers india',
    '/landing-page-design': 'high-converting landing page design, conversion rate optimization, landing page design services, custom landing pages',
    '/google-ads-services': 'performance google ads management agency, ppc marketing india, google ads campaign optimization, search engine marketing',
    '/social-media-marketing': 'social media marketing agency, organic brand growth, instagram marketing services, brand aesthetics',
    '/portfolio': 'bielco portfolio, custom web design showcase, digital marketing case studies, website development examples',
    '/case-studies': 'web development case studies, digital marketing success stories, client portfolio',
    '/blog': 'digital marketing blog, web development tips, seo strategies, google ads optimization guide',
    '/privacy-policy': '',
    '/terms': '',
    '/cookie-policy': ''
}

for route, keywords in updates.items():
    if route in data:
        data[route]['keywords'] = keywords

with open(file_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print('Updated seoData.json')
