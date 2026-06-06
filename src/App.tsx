import React, { useState } from 'react';
import './BlackjackGame.css';

// Kártya hátlap képe
const cardBackImage = 'https://deckofcardsapi.com/static/img/back.png';

// Helper function to calculate card value
const getCardValue = (card: { value: string; suit: string; code: string; image: string }) => {
  if (card.value === 'ACE') return 11;
  if (['KING', 'QUEEN', 'JACK'].includes(card.value)) return 10;
  return parseInt(card.value);
};

// Helper function to calculate hand score with ace adjustment
const calculateScore = (hand: Array<{ value: string; suit: string; code: string; image: string }>) => {
  let score = 0;
  let aces = 0;
  hand.forEach((card) => {
    const value = getCardValue(card);
    score += value;
    if (card.value === 'ACE') aces++;
  });
  while (score > 21 && aces > 0) {
    score -= 10;
    aces--;
  }
  return score;
};

// Helper function to check for Blackjack
const isBlackjack = (hand: Array<{ value: string; suit: string; code: string; image: string }>) => {
  return hand.length === 2 && calculateScore(hand) === 21;
};

// Helper function to check if a hand can be split
const canSplit = (hand: Array<{ value: string; suit: string; code: string; image: string }>) => {
  return hand.length === 2 && getCardValue(hand[0]) === getCardValue(hand[1]);
};

// Component for a single hand with animation
const Hand: React.FC<{
  cards: Array<{ value: string; suit: string; code: string; image: string }>;
  isDealer: boolean;
  hiddenIndex: number | null;
  isDrawing?: boolean;
  revealHidden?: boolean;
}> = ({ cards, isDealer, hiddenIndex = null, isDrawing = false, revealHidden = false }) => {
  return (
    <div className={`hand ${isDealer ? 'dealer-hand' : 'player-hand'}`}>
      {cards.map((card, index) => (
        <div
          key={card.code || `hidden-${index}`}
          className="card-container"
          style={{
            transform: `translateX(${index * 20}px)`,
            transition: 'transform 0.5s ease-in-out',
          }}
        >
          {hiddenIndex === index ? (
            <div
              className="card-flip-container"
              style={{
                transform: revealHidden ? 'rotateY(180deg)' : 'rotateY(0deg)',
                transition: 'transform 0.6s ease-in-out',
              }}
            >
              <div className="card-inner">
                <img src={cardBackImage} alt="Hidden card" className="card card-back" />
                <img src={card.image} alt={`${card.value} of ${card.suit}`} className="card card-front" />
              </div>
            </div>
          ) : (
            <img
              src={card.image}
              alt={`${card.value} of ${card.suit}`}
              className="card"
              style={{
                opacity: isDrawing && index === cards.length - 1 ? 0 : 1,
                animation: isDrawing && index === cards.length - 1 ? 'drawCard 0.5s ease-in-out forwards' : 'none',
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
};

// Main App Component
const BlackjackGame: React.FC = () => {
  const [deckId, setDeckId] = useState<string | null>(null);
  const [hands, setHands] = useState<Array<{
    cards: Array<{ value: string; suit: string; code: string; image: string }>;
    score: number;
    status: string;
    isBlackjack: boolean;
    result: string | null;
  }>>([]);
  const [dealerHand, setDealerHand] = useState<Array<{ value: string; suit: string; code: string; image: string }>>([]);
  const [dealerScore, setDealerScore] = useState<number>(0);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [numHands, setNumHands] = useState<number>(1);
  const [currentHandIndex, setCurrentHandIndex] = useState<number>(0);
  const [dealerHasAce, setDealerHasAce] = useState<boolean>(false);
  const [drawingHandIndex, setDrawingHandIndex] = useState<number | null>(null);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [revealDealerHidden, setRevealDealerHidden] = useState<boolean>(false);

  // Initialize a new deck
  const shuffleDeck = async () => {
    const response = await fetch('https://deckofcardsapi.com/api/deck/new/shuffle/?deck_count=6');
    const data = await response.json();
    setDeckId(data.deck_id);
    return data.deck_id;
  };

  // Draw a card from the deck
  const drawCard = async (deckId: string) => {
    const response = await fetch(`https://deckofcardsapi.com/api/deck/${deckId}/draw/?count=1`);
    const data = await response.json();
    return data.cards[0];
  };

  // Start a new game
  const startGame = async () => {
    if (gameStarted && !gameOver) return;

    setGameStarted(true);
    setGameOver(false);
    setDrawingHandIndex(null);
    setRevealDealerHidden(false);

    // Shuffle and get deck ID
    const newDeckId = await shuffleDeck();
    if (!newDeckId) return;

    // Deal initial cards to dealer (1 visible, 1 hidden)
    const dealerCards = [];
    for (let i = 0; i < 2; i++) {
      const card = await drawCard(newDeckId);
      if (card) dealerCards.push(card);
    }
    setDealerHand(dealerCards);
    setDealerHasAce(dealerCards.some(card => card.value === 'ACE'));

    // Deal initial cards to each hand (2 cards per hand)
    const newHands = [];
    for (let i = 0; i < numHands; i++) {
      const handCards = [];
      for (let j = 0; j < 2; j++) {
        const card = await drawCard(newDeckId);
        if (card) handCards.push(card);
      }
      const score = calculateScore(handCards);
      const hasBlackjack = isBlackjack(handCards);
      newHands.push({
        cards: handCards,
        score: score,
        status: hasBlackjack ? 'blackjack' : 'playing',
        isBlackjack: hasBlackjack,
        result: null,
      });
    }
    setHands(newHands);
    setCurrentHandIndex(0);

    // Check if any hand has Blackjack
    const anyHandHasBlackjack = newHands.some(hand => hand.isBlackjack);
    if (anyHandHasBlackjack) {
      // Check if dealer has Blackjack
      const dealerHasBlackjack = isBlackjack(dealerCards);
      if (dealerHasBlackjack) {
        const updatedHands = newHands.map(hand => ({
          ...hand,
          result: hand.isBlackjack ? 'push' : 'lose'
        }));
        setHands(updatedHands);
        setDealerScore(calculateScore(dealerCards));
        setRevealDealerHidden(true);
        setGameOver(true);
      } else {
        const updatedHands = newHands.map(hand => ({
          ...hand,
          result: hand.isBlackjack ? 'win' : null
        }));
        setHands(updatedHands);
        setDealerScore(calculateScore(dealerCards));
        setRevealDealerHidden(true);
        setGameOver(true);
      }
    } else {
      // If no Blackjack, continue the game
      setDealerScore(calculateScore([dealerCards[0]])); // Only visible card
    }
  };

  // Hit: Draw a card for the current hand
  const hit = async () => {
    if (gameOver || hands[currentHandIndex].status !== 'playing' || !deckId) return;

    setDrawingHandIndex(currentHandIndex);
    await new Promise(resolve => setTimeout(resolve, 100));

    const card = await drawCard(deckId);
    if (!card) {
      setDrawingHandIndex(null);
      return;
    }

    const newHands = [...hands];
    newHands[currentHandIndex].cards.push(card);
    newHands[currentHandIndex].score = calculateScore(newHands[currentHandIndex].cards);

    // Check for bust
    if (newHands[currentHandIndex].score > 21) {
      newHands[currentHandIndex].status = 'bust';
    }

    setHands(newHands);
    setDrawingHandIndex(null);

    // Move to next hand if current hand is bust or has 21
    if (newHands[currentHandIndex].status === 'bust' || newHands[currentHandIndex].score === 21) {
      if (currentHandIndex < newHands.length - 1) {
        setCurrentHandIndex(currentHandIndex + 1);
      } else {
        await dealerPlay();
      }
    }
  };

  // Stand: Move to next hand or let dealer play
  const stand = async () => {
    if (gameOver || hands[currentHandIndex].status !== 'playing') return;

    const newHands = [...hands];
    newHands[currentHandIndex].status = 'stand';
    setHands(newHands);

    if (currentHandIndex < newHands.length - 1) {
      setCurrentHandIndex(currentHandIndex + 1);
    } else {
      await dealerPlay();
    }
  };

  // Split: Split the current hand into two hands
  const split = async () => {
    if (gameOver || hands[currentHandIndex].status !== 'playing' || !canSplit(hands[currentHandIndex].cards) || !deckId) return;

    const currentHand = hands[currentHandIndex];
    const newHands = [...hands];

    // Remove the current hand
    newHands.splice(currentHandIndex, 1);

    // Create two new hands from the split
    const card1 = currentHand.cards[0];
    const card2 = currentHand.cards[1];

    // Draw two new cards for the split hands
    setDrawingHandIndex(currentHandIndex);
    await new Promise(resolve => setTimeout(resolve, 100));

    const newCard1 = await drawCard(deckId);
    const newCard2 = await drawCard(deckId);
    if (!newCard1 || !newCard2) {
      setDrawingHandIndex(null);
      return;
    }

    const hand1 = {
      cards: [card1, newCard1],
      score: calculateScore([card1, newCard1]),
      status: 'playing',
      isBlackjack: false,
      result: null,
    };

    const hand2 = {
      cards: [card2, newCard2],
      score: calculateScore([card2, newCard2]),
      status: 'playing',
      isBlackjack: false,
      result: null,
    };

    // Insert the new hands at the current index
    newHands.splice(currentHandIndex, 0, hand1, hand2);

    setHands(newHands);
    setDrawingHandIndex(null);
    setCurrentHandIndex(currentHandIndex);
  };

  // Dealer's turn
  const dealerPlay = async () => {
    if (!deckId) return;

    // Reveal dealer's hidden card with flip animation
    setRevealDealerHidden(true);
    await new Promise(resolve => setTimeout(resolve, 600)); // Wait for flip animation

    let newDealerHand = [...dealerHand];
    let newDealerScore = calculateScore(newDealerHand);

    // Dealer draws until score is at least 17 (stands on soft 17)
    while (newDealerScore < 17 || (newDealerScore === 17 && !newDealerHand.some(card => card.value === 'ACE'))) {
      setDrawingHandIndex(-1); // Special index for dealer
      await new Promise(resolve => setTimeout(resolve, 100));

      const card = await drawCard(deckId);
      if (!card) break;
      newDealerHand.push(card);
      newDealerScore = calculateScore(newDealerHand);
      setDealerHand([...newDealerHand]);
      setDealerScore(newDealerScore);
      setDrawingHandIndex(null);
      await new Promise(resolve => setTimeout(resolve, 500)); // Animation delay
    }

    setDealerHand(newDealerHand);
    setDealerScore(newDealerScore);

    // Determine game results
    const dealerBust = newDealerScore > 21;
    const dealerHasBlackjack = isBlackjack(newDealerHand);

    const newHands = hands.map(hand => {
      if (hand.status === 'blackjack') {
        return { ...hand, result: dealerHasBlackjack ? 'push' : 'win' };
      }
      if (hand.status === 'bust') {
        return { ...hand, result: 'lose' };
      }
      if (dealerBust) {
        return { ...hand, result: 'win' };
      }
      if (hand.score > newDealerScore) {
        return { ...hand, result: 'win' };
      }
      if (hand.score < newDealerScore) {
        return { ...hand, result: 'lose' };
      }
      return { ...hand, result: 'push' };
    });

    setHands(newHands);
    setGameOver(true);
  };

  // Change number of hands
  const handleNumHandsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (gameStarted && !gameOver) return;
    const value = parseInt(e.target.value);
    if (value >= 1 && value <= 4) {
      setNumHands(value);
    }
  };

  return (
    <div className="app">
      <h1>Blackjack</h1>

      <div className="controls">
        <label>
          Number of Hands:
          <input
            type="number"
            min="1"
            max="4"
            value={numHands}
            onChange={handleNumHandsChange}
            disabled={gameStarted && !gameOver}
          />
        </label>
        <button
          onClick={startGame}
          className="button"
          disabled={gameStarted && !gameOver}
        >
          New Game
        </button>
      </div>

      <div className="game-area">
        <div className="dealer-section">
          <h2>
            Dealer: {gameOver || revealDealerHidden ? dealerScore : '?'}
            {dealerHasAce && !gameOver && !revealDealerHidden && ' (Ace)'}
            {gameOver && isBlackjack(dealerHand) && ' (Blackjack!)'}
          </h2>
          <Hand
            cards={dealerHand}
            isDealer={true}
            hiddenIndex={gameOver || revealDealerHidden ? null : 0}
            isDrawing={drawingHandIndex === -1}
            revealHidden={revealDealerHidden}
          />
        </div>

        <div className="player-section">
          {hands.map((hand, index) => (
            <div key={index} className={`player-hand-container ${index === currentHandIndex && !gameOver ? 'active' : ''}`}>
              <h3>
                Hand {index + 1}: {hand.score}
                {hand.status === 'bust' && ' (Bust!)'}
                {hand.isBlackjack && ' (Blackjack!)'}
                {gameOver && hand.result && ` (${hand.result})`}
              </h3>
              <Hand
                cards={hand.cards}
                isDealer={false}
                hiddenIndex={null}
                isDrawing={drawingHandIndex === index}
              />
              {index === currentHandIndex && !gameOver && hand.status === 'playing' && (
                <div className="hand-controls">
                  <button onClick={hit} className="button">Hit</button>
                  <button onClick={stand} className="button">Stand</button>
                  {canSplit(hand.cards) && (
                    <button onClick={split} className="button">Split</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BlackjackGame;