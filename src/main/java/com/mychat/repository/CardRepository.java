package com.mychat.repository;

import com.mychat.domain.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findAllByOrderByCreatedAtDesc();
    List<Card> findAllByOwnerOrderByCreatedAtDesc(String owner);
    Optional<Card> findByIdAndOwner(Long id, String owner);
}
