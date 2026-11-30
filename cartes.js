// Cartes à collectionner : séries par univers. « jeu » = numéro Steam du jeu dont on reprend la jaquette.
// Uniquement des personnages. Chaque série : 6 cartes permanentes + 1 carte limitée, disponible seulement la semaine où la série est mise en avant.
window.CARTES_SERIES = [
  { id: 'tekken', nom: 'Tekken Universe', jeu: 1778820, cartes: [
    ['kazuya', 'Kazuya Mishima', 'Personnage', 'mythique', 'Héritier du sang du diable, prêt à tout pour renverser son père.'],
    ['jin', 'Jin Kazama', 'Personnage', 'legendaire', 'Fils de Kazuya, en lutte contre le gène qu’il porte.'],
    ['heihachi', 'Heihachi Mishima', 'Personnage', 'epique', 'Le patriarche du clan Mishima et fondateur du tournoi.'],
    ['king', 'King', 'Personnage', 'rare', 'Le lutteur au masque de jaguar.'],
    ['hwoarang', 'Hwoarang', 'Personnage', 'commune', 'Spécialiste du taekwondo, rival de toujours de Jin.'],
    ['nina', 'Nina Williams', 'Personnage', 'commune', 'Tueuse à gages d’une précision redoutable.'],
    ['lars', 'Lars Alexandersson', 'Personnage', 'limitee', 'Fils caché de Heihachi, chef de la rébellion Tekken Force.']
  ] },
  { id: 'ff', nom: 'Final Fantasy Collection', jeu: 2909400, cartes: [
    ['sephiroth', 'Sephiroth', 'Boss', 'mythique', 'L’ancien héros du SOLDAT devenu l’ennemi de la planète.', 2909400],
    ['cloud', 'Cloud Strife', 'Personnage', 'legendaire', 'Ex-membre du SOLDAT, mercenaire à la grande épée.', 2909400],
    ['clive', 'Clive Rosfield', 'Personnage', 'epique', 'Premier bouclier de Rosaria, en quête de vengeance.', 2515020],
    ['tifa', 'Tifa Lockhart', 'Personnage', 'rare', 'Amie d’enfance de Cloud, combattante à mains nues.', 2909400],
    ['aerith', 'Aerith Gainsborough', 'Personnage', 'commune', 'Dernière descendante des Anciens, vendeuse de fleurs à Midgar.', 2909400],
    ['barret', 'Barret Wallace', 'Personnage', 'commune', 'Chef d’Avalanche, au bras armé d’une mitrailleuse.', 2909400],
    ['jill', 'Jill Warrick', 'Personnage', 'limitee', 'Amie d’enfance de Clive, Émissaire de Shiva.', 2515020]
  ] },
  { id: 'souls', nom: 'Soulsborne Archives', jeu: 1245620, cartes: [
    ['malenia', 'Malenia, Lame de Miquella', 'Boss', 'mythique', 'Invaincue au combat, déesse de la pourriture écarlate.', 1245620],
    ['loup', 'Le Loup', 'Personnage', 'legendaire', 'Le shinobi manchot au service du jeune seigneur Kuro.', 814380],
    ['cendre', 'L’Âme des cendres', 'Boss', 'epique', 'L’incarnation de tous ceux qui ont lié la Flamme.', 374320],
    ['gardienne', 'La Gardienne du feu', 'Personnage', 'rare', 'Elle veille sur le sanctuaire et renforce le Cendré.', 374320],
    ['ranni', 'Ranni la sorcière', 'Personnage', 'commune', 'Demi-dieu au visage caché, qui suit sa propre voie.', 1245620],
    ['siegward', 'Siegward de Catarina', 'Personnage', 'commune', 'Chevalier à l’armure en oignon, fidèle à sa promesse.', 374320],
    ['genichiro', 'Genichiro Ashina', 'Boss', 'limitee', 'Le petit-fils du seigneur d’Ashina, maître de l’arc.', 814380]
  ] },
  { id: 'witcher', nom: 'The Witcher Chronicles', jeu: 292030, cartes: [
    ['geralt', 'Geralt de Riv', 'Personnage', 'mythique', 'Le Loup Blanc, sorceleur de l’école du Loup.'],
    ['ciri', 'Ciri', 'Personnage', 'legendaire', 'L’enfant de la Destinée, porteuse du Sang Ancien.'],
    ['yennefer', 'Yennefer de Vengerberg', 'Personnage', 'epique', 'Magicienne puissante, liée à Geralt et à Ciri.'],
    ['triss', 'Triss Merigold', 'Personnage', 'rare', 'Magicienne de Témérie et amie de longue date de Geralt.'],
    ['vesemir', 'Vesemir', 'Personnage', 'commune', 'Le plus ancien sorceleur de Kaer Morhen, mentor de Geralt.'],
    ['jaskier', 'Jaskier', 'Personnage', 'commune', 'Barde et poète, ami fidèle de Geralt.'],
    ['eredin', 'Eredin', 'Boss', 'limitee', 'Le roi de la Chasse sauvage.']
  ] },
  { id: 'gta', nom: 'GTA Legends', jeu: 271590, cartes: [
    ['trevor', 'Trevor Philips', 'Personnage', 'mythique', 'Imprévisible, violent, et pilote hors pair.'],
    ['michael', 'Michael De Santa', 'Personnage', 'legendaire', 'Braqueur à la retraite, rattrapé par son passé.'],
    ['franklin', 'Franklin Clinton', 'Personnage', 'epique', 'Jeune chauffeur de Los Santos aux grandes ambitions.'],
    ['lester', 'Lester Crest', 'Personnage', 'rare', 'Le cerveau des casses de la bande.'],
    ['jimmy', 'Jimmy De Santa', 'Personnage', 'commune', 'Le fils de Michael, toujours fourré dans les ennuis.'],
    ['ron', 'Ron Jakowski', 'Personnage', 'commune', 'Le voisin paranoïaque et fidèle associé de Trevor.'],
    ['lamar', 'Lamar Davis', 'Personnage', 'limitee', 'Le meilleur ami de Franklin, roi des embrouilles.']
  ] },
  { id: 're', nom: 'Resident Evil Files', jeu: 2050650, cartes: [
    ['leon', 'Leon S. Kennedy', 'Personnage', 'mythique', 'Ancien policier de Raccoon City devenu agent du gouvernement.', 2050650],
    ['mr-x', 'Mr. X', 'Boss', 'legendaire', 'Le Tyran au chapeau qui ne cesse jamais la poursuite.', 883710],
    ['claire', 'Claire Redfield', 'Personnage', 'epique', 'Venue chercher son frère, elle tombe en pleine épidémie.', 883710],
    ['marchand', 'Le Marchand', 'Personnage', 'rare', 'Toujours là pour acheter, vendre et améliorer.', 2050650],
    ['ashley', 'Ashley Graham', 'Personnage', 'commune', 'La fille du président, que Leon doit ramener.', 2050650],
    ['luis', 'Luis Sera', 'Personnage', 'commune', 'Chercheur espagnol qui aide Leon à sa façon.', 2050650],
    ['ada', 'Ada Wong', 'Personnage', 'limitee', 'Espionne aux intentions toujours floues.', 2050650]
  ] }
];

// Portraits des personnages : mets l'image dans img/cartes/ (ex. tekken-kazuya.webp, format portrait 5:7),
// puis ajoute son nom ici, par exemple 'tekken-kazuya'. Sans portrait, la carte reprend la jaquette du jeu.
window.CARTES_PORTRAITS = [];
