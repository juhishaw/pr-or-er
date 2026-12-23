/**
 * Everyone has a small story in three parts. Each part needs one thing from you, and there is one
 * part a day, so there is a reason to come back tomorrow.
 */
export type Deed = 'talk' | 'coffee' | 'duel';
export interface Chapter { need: Deed; says: string; note: string }
export interface Story { title: string; parts: Chapter[] }

export const STORIES: Record<string, Story> = {
  botbunty: { title: 'Bunty and leg day', parts: [
    { need: 'talk', says: 'Leg day? Kal pakka. Pichhle saal bhi yahi bola tha', note: 'Bunty has not trained legs since last year.' },
    { need: 'coffee', says: 'Theek hai, ek squat. Sirf ek. Kisi ko batana mat', note: 'Bunty did one squat and told everyone.' },
    { need: 'duel', says: 'Seedhiyan nahi utar pa raha. Leg day ho gaya!', note: 'Bunty finally did leg day. The stairs won.' },
  ] },
  botpinky: { title: "Pinky's missing rep", parts: [
    { need: 'duel', says: 'Tumhara last rep count nahi hua. Main dekh rahi thi', note: 'Pinky keeps a notebook of every rep in the gym.' },
    { need: 'talk', says: 'Notebook mein ek rep kam hai. Mera apna!', note: 'One rep is missing from the notebook, and it is Pinky\'s.' },
    { need: 'coffee', says: 'Mil gaya! Coffee ke daag ke neeche tha', note: 'The missing rep was under a coffee stain. Order is restored.' },
  ] },
  botdeepak: { title: 'Decaf Deepak and the real coffee', parts: [
    { need: 'talk', says: 'Asli coffee? Dil tez chalega toh?', note: 'Deepak has never had a real coffee.' },
    { need: 'coffee', says: 'Ek sip liya. Mujhe awaazein dikh rahi hain', note: 'Deepak took one real sip and can now see sounds.' },
    { need: 'duel', says: 'Poora cup piya! Kal se phir decaf. Neend pyaari hai', note: 'Deepak finished a whole cup, then went back to decaf, happily.' },
  ] },
  botmeera: { title: "Meera's secret", parts: [
    { need: 'talk', says: 'Form sab kuch hai. Meri bhi hamesha aisi nahi thi', note: 'Meera was not always the form expert.' },
    { need: 'coffee', says: 'Meri pehli deadlift ka video hai. Delete karwa do', note: 'Somewhere there is a video of Meera\'s first deadlift.' },
    { need: 'duel', says: 'Video dekh lo. Sab yahin se shuru karte hain', note: 'Meera showed everyone the video. It was terrible. Everyone clapped.' },
  ] },
  botsana: { title: 'Sana knows something', parts: [
    { need: 'talk', says: 'Ek baat pata chali hai. Abhi nahi bataungi', note: 'Sana has gossip and is enjoying it far too much.' },
    { need: 'coffee', says: 'Gym mein koi raat ko chhup ke lift karta hai', note: 'Someone lifts here in secret at night.' },
    { need: 'duel', says: 'Woh main hoon! 140 kilo. Ab tum bhi secret rakhna', note: 'The secret night lifter is Sana.' },
  ] },
  botrik: { title: 'Rik meets a barbell', parts: [
    { need: 'talk', says: 'Barbell? Woh toh ghoor raha hai mujhe', note: 'Rik thinks the barbell is staring.' },
    { need: 'coffee', says: 'Maine usko haath lagaya. Thanda tha. Theek tha', note: 'Rik touched a barbell for the first time.' },
    { need: 'duel', says: 'Ek rep! Ab wapas treadmill. Relationship slow rakhte hain', note: 'Rik did one deadlift. They are taking it slowly.' },
  ] },
  botdivya: { title: 'Divya and the long meeting', parts: [
    { need: 'talk', says: 'Meeting chal rahi hai. Main mute pe hoon. Shh', note: 'Divya is lifting in the middle of a meeting.' },
    { need: 'coffee', says: 'Boss ne poocha clank kya hai. Maine bola construction', note: 'The boss heard the bar drop and believes there is construction.' },
    { need: 'duel', says: 'Boss bhi join ho gaya! Ab meeting yahin hoti hai', note: 'The boss joined the gym. All meetings now happen here.' },
  ] },
  botpappu: { title: "Pappu's phone problem", parts: [
    { need: 'talk', says: '190 kilo uthta hai, par yeh OTP nahi aata', note: 'Pappu can lift anything except a login screen.' },
    { need: 'coffee', says: 'Pehli selfie li. Sirf maatha aaya', note: 'Pappu took a first selfie. It is mostly forehead.' },
    { need: 'duel', says: 'Ghee recipe viral ho gayi! Yeh viral kya hota hai?', note: 'Pappu\'s ghee recipe went viral. Pappu is not sure what that means.' },
  ] },
  botkiran: { title: 'The perfect filter coffee', parts: [
    { need: 'coffee', says: 'Yeh recipe Paati ki hai. Ek cheez missing hai', note: 'Kiran is trying to copy a grandmother\'s filter coffee. Something is missing.' },
    { need: 'coffee', says: 'Chicory badli. Paas hai, par wahi nahi', note: 'New chicory. Closer, but not the same.' },
    { need: 'coffee', says: 'Paati ne phone pe bataya: cup garam karo. Bas!', note: 'The secret was a warm cup. It was always a warm cup.' },
  ] },
  botshalu: { title: 'The fees register', parts: [
    { need: 'talk', says: 'Register mein ek naam hai jo 2019 se baaki hai', note: 'Someone has owed fees since 2019.' },
    { need: 'talk', says: 'Naam mil gaya. Main bata nahi sakti. Sharam aa rahi hai', note: 'Shalu ji found the name and went very quiet.' },
    { need: 'talk', says: 'Woh naam mera tha. Bhar diya. Late fee ke saath!', note: 'It was Shalu ji. Paid in full, with the late fee.' },
  ] },
};
