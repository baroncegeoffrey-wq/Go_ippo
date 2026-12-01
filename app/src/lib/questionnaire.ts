// Questionnaire d'interview (personas) : les questions, partagées entre la page publique /questionnaire
// et la page admin /admin-questionnaire qui compte les réponses. Ajouter une question ici suffit.
export type Question =
  | { id: string; kind: 'one' | 'many'; title: string; help?: string; options: string[] }
  | { id: string; kind: 'text'; title: string; help?: string; placeholder?: string; optional?: boolean };

export const QUESTIONS: Question[] = [
  { id: 'freq', kind: 'one', title: 'Aujourd\'hui, tu cours ?', options: ['Jamais', 'J\'ai essayé, puis arrêté', 'De temps en temps', '1 fois par semaine', '2 ou 3 fois par semaine', 'Plus souvent'] },
  { id: 'with', kind: 'one', title: 'Quand tu cours, c\'est plutôt…', options: ['Seul', 'Avec un ou une amie', 'En club ou en groupe', 'Je ne cours pas encore'] },
  { id: 'brakes', kind: 'many', title: 'Qu\'est-ce qui t\'empêche de courir plus ?', help: 'Plusieurs réponses possibles.', options: ['La motivation', 'Le temps', 'Peur de ne pas avoir le niveau', 'Courir seul, c\'est ennuyeux', 'Courir seul ne me rassure pas', 'Les enfants, la garde', 'Une blessure, la santé', 'Rien, je cours autant que je veux'] },
  { id: 'club', kind: 'one', title: 'Un run club, ça t\'intimide ?', options: ['Oui, beaucoup', 'Un peu', 'Non, pas du tout', 'Je n\'y ai jamais pensé'] },
  { id: 'wants', kind: 'many', title: 'Qu\'est-ce qui te donnerait envie de courir avec d\'autres ?', help: 'Plusieurs réponses possibles.', options: ['Des gens de mon niveau', 'Des sorties près de chez moi', 'Un objectif commun en équipe', 'Des petits défis pour le fun', 'Ne jamais être comparé sur l\'allure', 'Pouvoir venir avec les enfants', 'Rencontrer du monde', 'Courir en sécurité, accompagné'] },
  { id: 'apps', kind: 'many', title: 'Tu utilises une appli pour courir ?', options: ['Strava', 'Nike Run Club', 'Garmin Connect', 'L\'appli de mon téléphone ou de ma montre', 'Une autre', 'Aucune'] },
  { id: 'dislike', kind: 'text', title: 'Ce que tu n\'aimes pas dans ces applis ?', placeholder: 'Ex : tout le monde voit mon allure, c\'est payant…', optional: true },
  { id: 'magic', kind: 'text', title: 'Baguette magique : une appli de course pourrait faire une seule chose pour toi. Laquelle ?', placeholder: 'Écris ce qui te vient, même un détail.', optional: true },
  { id: 'age', kind: 'one', title: 'Ton âge', options: ['Moins de 25 ans', '25 à 34 ans', '35 à 44 ans', '45 ans et plus'] },
  { id: 'parent', kind: 'one', title: 'Tu as des enfants à la maison ?', options: ['Oui', 'Non'] },
  { id: 'city', kind: 'text', title: 'Ta ville ?', placeholder: 'Paris, Montreuil, Lyon…', optional: true },
];
