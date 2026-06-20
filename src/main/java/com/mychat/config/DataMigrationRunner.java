package com.mychat.config;

import com.mychat.domain.Card;
import com.mychat.repository.CardRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataMigrationRunner implements CommandLineRunner {

    private final CardRepository cardRepository;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Starting Data Migration Check for OCR Cards...");
        List<Card> allCards = cardRepository.findAll();
        int updateCount = 0;

        for (Card card : allCards) {
            if (card.getOwner() == null || card.getOwner().trim().isEmpty()) {
                card.setOwner("DragonKim");
                updateCount++;
            }
        }

        if (updateCount > 0) {
            cardRepository.saveAll(allCards);
            log.info("Successfully migrated {} cards to owner 'DragonKim'.", updateCount);
        } else {
            log.info("No cards needed migration.");
        }
    }
}
