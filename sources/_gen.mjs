// Écrit sources.json, la seule source des données de la page « Sources ».
// Depuis la racine du dépôt : node sources/_gen.mjs sources/sources.json
//
// Ajouter un jeu : un bloc dans « jeux » (couleur, emblème dans
// assets/vitrine, puis cartes et scellés en fr, en, ja, ou absent()), et ses
// nouvelles sources dans « sources », déjà nommées dans les mentions légales.
// Un pourcentage ne s'écrit que s'il a été mesuré, avec sa date de relevé.
// Changer ensuite ?v= dans index.html et page.js (cache de 10 minutes).
//
// Le tiret bas du nom empêche GitHub Pages de publier ce fichier.
import { writeFileSync } from 'node:fs';
const P='2026-12-25', F='2026-12-20', J='2026-12-21';
const src=(id,etat,apport,rang)=>({id,etat,...(rang?{rang}:{}),apport});
const L=(etat,nombre,sources,texte,releve=P)=>({etat,...(nombre?{nombre}:{}),...(texte?{texte}:{}),releve,sources});
const M=(etat,part,sources,texte,releve=P,partRepere)=>({etat,...(part!=null?{part}:{}),...(partRepere!=null?{partRepere}:{}),...(texte?{texte}:{}),releve,sources});
const absent=(texte,mot)=>({etat:'absent',...(mot?{mot}:{}),texte});
const nom={fr:'français',en:'anglais',ja:'japonais'};
const annonces=(l,ct=true)=>[src('ebay','partiel',`Annonces en ${nom[l]}, quand il y en a assez`,1),...(ct?[src('cardtrader','partiel',`Annonces en ${nom[l]}, quand il y en a assez`,1)]:[])];
// scellés : même mécanique pour les huit jeux
const sEn=(n,part,date=P,etatL='couvert',txt)=>({
  liste:L(etatL,n,[src('tcgplayer','couvert','Boosters, displays, decks et coffrets')],txt),
  images:M('couvert',100,[src('tcgplayer','couvert','Photo du produit')]),
  prix:M(part>=90?'couvert':'partiel',part,[src('tcgplayer',part>=90?'couvert':'partiel','Prix du marché américain, converti en euros',1)])
});
const sFr=(n,vrai,ref,etatL='partiel')=>({
  liste:L(etatL,n,[src('tcgplayer',etatL,'Éditions françaises reconnues à partir du produit anglais')],etatL==='partiel'?"Les éditions françaises que nous savons reconnaître.":null),
  images:M('repere',100,[src('tcgplayer','repere','Photo du produit anglais')],"La photo est celle du produit anglais."),
  prix:M('repere',vrai,[src('ebay','partiel','Annonces françaises, quand il y en a assez',1),src('tcgplayer','repere',"Prix du produit anglais, étiqueté « Réf. anglaise »",2)],
    vrai?`${vrai} % des produits ont un prix français. ${ref} % affichent le prix anglais, étiqueté « Réf. anglaise ».`:`Presque tous les prix sont ceux du produit anglais, étiquetés « Réf. anglaise ».`,P,ref)
});
const jeux=[
{id:'pokemon',nom:'Pokémon',couleur:'#F5C93B',embleme:'/assets/vitrine/emb-pokemon.svg',
 cartes:{
  fr:{liste:L('couvert',20233,[src('tcgdex','couvert','Extensions, noms et numéros français')],null,F),
   images:M('partiel',85,[src('tcgdex','partiel','Image de la carte française',1),src('pokemontcg','partiel',"Image de secours, quand la première manque",2)],"Tu peux choisir de voir l'image d'une autre langue quand la française manque : la part monte alors à 97 %.",F),
   prix:M('couvert',null,[...annonces('fr'),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',3)],"La cote européenne est commune à toutes les langues.",F)},
  en:{liste:L('couvert',21439,[src('tcgdex','couvert','Extensions, noms et numéros anglais')],null,F),
   images:M('couvert',92,[src('tcgdex','couvert','Image de la carte anglaise',1),src('pokemontcg','partiel','Image de secours, quand la première manque',2)],null,F),
   prix:M('couvert',null,[src('tcgplayer','couvert','Cote américaine, convertie en euros',1),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2),src('ebay','partiel','Annonces, quand aucune cote n\'existe',3)],null,F)},
  ja:{liste:L('couvert',27520,[src('tcgdex','partiel','Extensions et noms japonais'),src('tcgplayer','partiel','Les cartes que la première source n\'a pas')],null,J),
   images:M('couvert',96,[src('tcgplayer','couvert','Image de la carte japonaise'),src('tcgdex','partiel','Image de la carte japonaise')],null,J),
   prix:M('partiel',null,[src('cardmarket','partiel','Cote européenne de la carte japonaise',1),src('tcgplayer','partiel','Cote américaine de la carte japonaise',2),src('cardtrader','partiel','Annonces en japonais',3),src('ebay','partiel','Annonces en japonais',3)],"Certaines cartes japonaises anciennes n'ont pas de prix.",J)}},
 scelles:{fr:sFr(2243,6,59),en:sEn(3010,64),
  ja:{liste:L('partiel',340,[src('tcgplayer','partiel','Produits japonais')]),images:M('couvert',100,[src('tcgplayer','couvert','Photo du produit japonais')]),prix:M('partiel',61,[src('tcgplayer','partiel','Prix du marché américain, converti en euros',1)])}},
 manque:{cartes:["15 % des cartes françaises n'ont pas encore leur image.","Les cartes du jeu mobile Pokémon Pocket ne sont pas suivies."],scelles:["Peu de scellés ont un vrai prix français.","Des coffrets sortis seulement en France peuvent manquer."]}},
{id:'yugioh',nom:'Yu-Gi-Oh!',couleur:'#B189E8',embleme:'/assets/vitrine/emb-yugioh.svg',
 cartes:{
  fr:{liste:L('couvert',14928,[src('ygoprodeck','couvert','Cartes et noms français',1),src('yugipedia','partiel','Noms français qui manquent ailleurs',2)],"Le nom est français sur presque toutes les cartes. Les extensions gardent leur nom anglais."),
   images:M('repere',100,[src('ygoprodeck','repere','Image de la carte anglaise')],"L'image est celle de la carte anglaise."),
   prix:M('repere',null,[...annonces('fr'),src('tcgplayer','repere',"Prix anglais de l'impression précise",2),src('cardmarket','repere','Cote de la version anglaise',3)],"Sans annonce française, le prix affiché est la « Cote de la version anglaise ».",P,95)},
  en:{liste:L('couvert',14928,[src('ygoprodeck','couvert','Cartes, extensions et raretés')]),
   images:M('couvert',100,[src('ygoprodeck','couvert','Image de la carte')]),
   prix:M('couvert',95,[...annonces('en'),src('tcgplayer','partiel',"Prix de l'impression précise",2),src('cardmarket','couvert','Cote européenne de la carte',3)])},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(1052,0,57),en:sEn(1231,57),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes japonaises.","Pas d'image de la carte française."],scelles:["Pas de scellés japonais.","Presque aucun vrai prix français."]}},
{id:'onepiece',nom:'One Piece',couleur:'#F2706C',embleme:'/assets/vitrine/emb-onepiece.svg',
 cartes:{fr:absent("Aucune source française pour l'instant."),
  en:{liste:L('couvert',3909,[src('optcg','couvert','Cartes, versions illustrées, decks et promos')],"Nombre relevé sur les 24 extensions principales. Les decks et les promos s'y ajoutent.",F),
   images:M('couvert',null,[src('optcg','couvert','Image de la carte')],null,F),
   prix:M('couvert',100,[...annonces('en'),src('tcgplayer','couvert','Cote américaine, convertie en euros',2)],"Mesuré sur les 24 extensions principales.",F)},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(153,21,64),en:sEn(468,80),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes françaises ni japonaises."],scelles:["Pas de scellés japonais.","Toutes les éditions françaises ne sont pas reconnues."]}},
{id:'lorcana',nom:'Disney Lorcana',couleur:'#35C6BC',embleme:'/assets/vitrine/emb-lorcana.svg',
 cartes:{
  fr:{liste:L('couvert',3463,[src('lorcanajson','couvert','Chapitres, noms et numéros français')]),
   images:M('couvert',100,[src('lorcanajson','couvert','Image de la carte française')]),
   prix:M('repere',null,[...annonces('fr'),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2)],"Sans annonce française, le prix affiché est celui de la carte anglaise.",P,99)},
  en:{liste:L('couvert',3556,[src('lorcanajson','couvert','Chapitres, noms et numéros anglais')],null,F),
   images:M('couvert',100,[src('lorcanajson','couvert','Image de la carte anglaise')],null,F),
   prix:M('couvert',99,[...annonces('en'),src('tcgplayer','couvert','Cote américaine, convertie en euros',2)],null,F)},
  ja:absent("Le jeu existe au Japon, mais nous n'avons pas de source.")},
 scelles:{fr:sFr(181,9,87,'couvert'),en:sEn(192,95),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes japonaises.","Peu de cartes ont un vrai prix français."],scelles:["Pas de scellés japonais.","Peu de vrais prix français."]}},
{id:'magic',nom:'Magic',couleur:'#C0A183',embleme:'/assets/vitrine/emb-magic.svg',
 cartes:{
  fr:{liste:L('couvert',60402,[src('scryfall','couvert','Extensions, noms et numéros français')],"Les extensions jamais sorties en français restent vides dans cette langue.",F),
   images:M('partiel',null,[src('scryfall','partiel','Image de la carte française')],"Pour les cartes d'avant 2005, l'image est souvent celle de la carte anglaise.",F),
   prix:M('couvert',null,[...annonces('fr'),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Cote américaine, convertie en euros',3)],"La cote européenne est commune à toutes les langues. Quelques éditions anciennes affichent la « Cote de la version anglaise ».",F)},
  en:{liste:L('couvert',97477,[src('scryfall','couvert','Extensions, noms et numéros anglais')],null,F),
   images:M('couvert',null,[src('scryfall','couvert','Image de la carte anglaise')],null,F),
   prix:M('couvert',null,[src('tcgplayer','couvert','Cote américaine, convertie en euros',1),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2)],null,F)},
  ja:{liste:L('couvert',63783,[src('scryfall','couvert','Extensions, noms et numéros japonais')],null,F),
   images:M('partiel',null,[src('scryfall','partiel','Image de la carte japonaise')],"Les cartes les plus anciennes peuvent ne pas avoir d'image.",F),
   prix:M('couvert',null,[...annonces('ja'),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Cote américaine, convertie en euros',3)],"La cote européenne est commune à toutes les langues.",F)}},
 scelles:{fr:sFr(2098,0,69),en:sEn(3856,73),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Les images françaises d'avant 2005 sont souvent en anglais."],scelles:["Pas de scellés japonais.","Presque aucun vrai prix français."]}},
{id:'starwarsunlimited',nom:'Star Wars: Unlimited',couleur:'#A9B2C4',embleme:'/assets/vitrine/emb-starwarsunlimited.svg',note:"Liste des cartes arrêtée en décembre 2026",
 cartes:{
  fr:{liste:L('partiel',10795,[src('ffg','partiel','Extensions, noms et numéros français, jusqu\'en décembre 2026')],"La liste est arrêtée en décembre 2026. Les cartes sorties depuis n'y sont pas."),
   images:M('couvert',100,[src('ffg','couvert','Image de la carte')],"Une carte sur dix environ montre son image anglaise."),
   prix:M('repere',null,[...annonces('fr',false),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2),src('cardtrader','repere','Les cartes que TCGplayer ne cote pas',3)],"Sans annonce française, le prix affiché est celui de la carte anglaise.",P,93)},
  en:absent("La liste s'est arrêtée en décembre 2026, sans l'anglais."),
  ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 scelles:{fr:sFr(76,3,92),en:sEn(121,87),ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 manque:{cartes:["Les cartes sorties après décembre 2026.","Pas de cartes anglaises."],scelles:["Toutes les éditions françaises ne sont pas reconnues."]}},
{id:'dragonball',nom:'Dragon Ball',couleur:'#F58A4E',embleme:'/assets/vitrine/emb-dragonball.svg',note:"Masters : cartes et scellés. Fusion World : scellés seulement",
 precisions:[{nom:'Masters',texte:"Cartes en français. Scellés en français et en anglais. Jamais imprimé en japonais."},{nom:'Fusion World',texte:"Scellés en anglais seulement, aucune carte. Jamais imprimé en français."}],
 cartes:{
  fr:{liste:L('partiel',7433,[src('bandai','couvert','Cartes de Masters, avec leur nom français')],"Masters seulement. Aucune carte de Fusion World."),
   images:M('couvert',100,[src('bandai','couvert','Image de la carte française')]),
   prix:M('repere',null,[...annonces('fr',false),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2),src('cardtrader','repere','Les cartes que TCGplayer ne cote pas',3)],"Sans annonce française, le prix affiché est celui de la carte anglaise.",P,91)},
  en:absent("Ni Masters ni Fusion World pour l'instant."),
  ja:absent("Masters n'a jamais été imprimé en japonais. Fusion World existe en japonais, mais nous ne l'avons pas.")},
 scelles:{fr:sFr(179,0,59),en:sEn(574,58,P,'couvert',"Masters et Fusion World réunis."),ja:absent("Masters n'a jamais été imprimé en japonais. Fusion World existe en japonais, mais nous ne l'avons pas.")},
 manque:{cartes:["Aucune carte de Fusion World.","Pas de cartes anglaises de Masters."],scelles:["Pas de scellés japonais de Fusion World.","Presque aucun vrai prix français."]}},
{id:'wow',nom:'World of Warcraft TCG',couleur:'#58A6DD',embleme:'/assets/vitrine/emb-wow.svg',
 cartes:{fr:absent("Aucune source française pour l'instant."),
  en:{liste:L('partiel',5509,[src('wowwiki','couvert','Extensions, noms et numéros anglais'),src('tcgplayer','partiel','Les cartes absentes du wiki')],"Quelques extensions sont incomplètes."),
   images:M('couvert',99,[src('wowwiki','couvert','Image de la carte'),src('tcgplayer','partiel','Image des cartes absentes du wiki')]),
   prix:M('partiel',49,[...annonces('en',false),src('tcgplayer','partiel','Cote américaine, convertie en euros',2)],"Le jeu n'est plus édité : beaucoup de cartes ne se vendent presque plus.")},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(43,0,25),en:sEn(64,20),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes françaises ni japonaises.","Une carte sur deux n'a pas de prix."],scelles:["Pas de scellés japonais.","Peu de prix : le jeu n'est plus édité."]}}
];
const sources=[
{id:'tcgdex',nom:'TCGdex',famille:'catalogue',role:'Les cartes Pokémon et leurs images, dans les trois langues.',mention:'Données de TCGdex sous licence MIT. Illustrations © The Pokémon Company',lien:'https://tcgdex.dev'},
{id:'pokemontcg',nom:'Pokémon TCG',famille:'catalogue',role:"Des images Pokémon de secours, quand TCGdex n'en a pas.",mention:'Illustrations © The Pokémon Company',lien:'https://pokemontcg.io'},
{id:'ygoprodeck',nom:'YGOPRODeck',famille:'catalogue',role:'Les cartes Yu-Gi-Oh! et leurs images.',mention:'Données de YGOPRODeck. Yu-Gi-Oh! © Konami Digital Entertainment',lien:'https://ygoprodeck.com'},
{id:'yugipedia',nom:'Yugipedia',famille:'catalogue',role:"Les noms français Yu-Gi-Oh! que YGOPRODeck n'a pas.",mention:"Textes sous licence CC BY-SA 4.0 : attribution et partage à l'identique",lien:'https://yugipedia.com'},
{id:'optcg',nom:'OPTCG',famille:'catalogue',role:'Les cartes One Piece et leurs images.',mention:"One Piece et le One Piece Card Game sont des marques d'Eiichiro Oda, Bandai, Shonen Jump et Viz Media",lien:'https://optcgapi.com'},
{id:'lorcanajson',nom:'LorcanaJSON, Ravensburger',court:'LorcanaJSON',famille:'catalogue',role:'Les cartes Disney Lorcana et leurs images, en français et en anglais.',mention:'Utilise des marques et des droits d\'auteur liés à Disney Lorcana TCG, dans le cadre de la Community Code Policy de Ravensburger',lien:'https://lorcanajson.org'},
{id:'scryfall',nom:'Scryfall',famille:'catalogue',role:'Les cartes Magic et leurs images, dans les trois langues.',mention:'Données de Scryfall. Contenu de fan non officiel, autorisé par la Fan Content Policy. Non approuvé par Wizards. Une partie des contenus utilisés appartient à Wizards of the Coast. © Wizards of the Coast LLC',lien:'https://scryfall.com'},
{id:'ffg',nom:'Fantasy Flight Games',famille:'catalogue',role:'Les cartes Star Wars: Unlimited, jusqu\'en décembre 2026.',mention:'© & ™ Lucasfilm Ltd.',lien:'https://starwarsunlimited.com'},
{id:'bandai',nom:'Bandai',famille:'catalogue',role:'Les cartes Dragon Ball Super Card Game Masters, en français.',mention:'© Bird Studio/Shueisha, Toei Animation, Bandai',lien:'https://www.dbs-cardgame.com/europe-fr/'},
{id:'wowwiki',nom:'warcraft.wiki.gg',famille:'catalogue',role:'Les cartes World of Warcraft TCG et leurs images.',mention:"Textes sous licence CC BY-SA 4.0 : attribution et partage à l'identique. Illustrations des cartes © Blizzard Entertainment, hors de cette licence",lien:'https://warcraft.wiki.gg'},
{id:'ebay',nom:'eBay',famille:'prix',nature:'Prix demandés, pas des ventes',role:'Des annonces en cours, dans ta langue.',mention:null,lien:'https://www.ebay.fr'},
{id:'cardtrader',nom:'CardTrader',famille:'prix',nature:'Prix demandés, pas des ventes',role:'Des annonces par langue, et des prix pour Dragon Ball et Star Wars: Unlimited quand TCGplayer n\'en a pas.',mention:"Autorisation écrite d'usage commercial",lien:'https://www.cardtrader.com/fr'},
{id:'cardmarket',nom:'Cardmarket',famille:'prix',nature:'Cote européenne',role:'La cote européenne des cartes Pokémon, Yu-Gi-Oh! et Magic.',mention:'Prix Cardmarket, relayés par TCGdex, Scryfall et YGOPRODeck',lien:'https://www.cardmarket.com/fr'},
{id:'tcgplayer',nom:'TCGplayer (via tcgcsv)',court:'TCGplayer',famille:'prix',nature:'Cote américaine',role:"La cote américaine des cartes, et les produits scellés avec leurs photos. Il complète aussi les cartes Pokémon et World of Warcraft.",mention:'This product uses TCGplayer data but is not endorsed or certified by TCGplayer',lien:'https://www.tcgplayer.com'},
{id:'frankfurter',nom:'Frankfurter',famille:'conversion',horsSchema:true,role:'Convertit en euros les prix en dollars.',mention:'Taux de référence de la Banque centrale européenne',lien:'https://frankfurter.dev'}
];
const data={
 majLe:P,
 types:[{id:'cartes',nom:'Cartes',unite:'cartes'},{id:'scelles',nom:'Scellés',unite:'produits'}],
 langues:[{id:'fr',nom:'Français',drapeau:'/assets/vitrine/drapeau-fr.svg'},{id:'en',nom:'Anglais',drapeau:'/assets/vitrine/drapeau-en.svg'},{id:'ja',nom:'Japonais',drapeau:'/assets/vitrine/drapeau-ja.svg'}],
 affichages:[{id:'liste',nom:'Liste',phrase:'de la liste',role:'Les noms, numéros et extensions que tu peux chercher et ajouter.'},{id:'images',nom:'Images',phrase:'des images',role:'La photo ou l\'illustration affichée dans l\'appli.'},{id:'prix',nom:'Prix',phrase:'des prix',role:'La valeur estimée. Les sources sont consultées dans l\'ordre, et la première qui répond donne le prix.'}],
 etats:[{id:'couvert',nom:'Couvert',texte:'Presque tout y est : 90 % ou plus quand c\'est mesuré.'},{id:'partiel',nom:'Partiel',texte:'Une partie seulement.'},{id:'repere',nom:'Autre langue',texte:'Le prix ou l\'image d\'une autre langue sert de repère. Pour un prix, l\'appli l\'écrit : « Réf. anglaise ».'},{id:'absent',nom:'Absent',texte:'Rien pour l\'instant.'}],
 sources,jeux};
// l'étiquette que l'appli écrit à côté du prix, d'après la langue de la carte et celle de la cote
const C={fr:'FR',en:'EN',ja:'JA'};
for(const j of jeux)for(const l of ['fr','en','ja']){
  const c=j.cartes[l];if(c.prix)for(const s of c.prix.sources){
    const autre=l==='en'?'Cote EN':`Cote EN (carte ${C[l]})`;
    if(s.id==='cardmarket')s.etiquette=j.id==='yugioh'&&l==='fr'?'Cote de la version anglaise':j.id==='pokemon'&&l==='ja'?`Cote ${C.ja}`:'Cote toutes langues';
    else if(s.rang===1&&(s.id==='ebay'||s.id==='cardtrader'))s.etiquette=`Cote ${C[l]}`;
    else if(j.id==='pokemon'&&l==='ja')s.etiquette=`Cote ${C.ja}`;
    else if(j.id==='pokemon'&&l==='en'&&s.id==='ebay')s.etiquette='Cote toutes langues';
    else if(j.id==='yugioh'||j.id==='onepiece')continue; // non vérifié : rien d'affiché
    else s.etiquette=autre;}
  const z=j.scelles[l];if(z.prix&&l==='fr')for(const s of z.prix.sources)s.etiquette=s.id==='ebay'?'Annonces eBay FR':'Réf. anglaise';
}
// contrôles
const ids=new Set(sources.map(s=>s.id)); const lus=new Set();
for(const j of jeux)for(const t of ['cartes','scelles'])for(const l of ['fr','en','ja']){const c=j[t][l];if(!c)throw j.id+t+l;for(const a of ['liste','images','prix'])if(c[a])for(const s of c[a].sources){if(!ids.has(s.id))throw s.id;lus.add(s.id)}}
for(const s of sources)if(!s.horsSchema&&!lus.has(s.id))throw 'inutile '+s.id;
const txt=JSON.stringify(data,null,1); writeFileSync(process.argv[2],txt);
for(const w of [/\bAPI\b/,/MCD/,/base de donn/i,/partenaire/i,/avocat/i,/quota/i])if(w.test(txt))console.log('MOT',w,txt.match(new RegExp('.{40}'+w.source+'.{20}','i'))?.[0]);
console.log('ok',txt.length);
