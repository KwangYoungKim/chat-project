package com.mychat.controller;

import com.mychat.domain.Card;
import com.mychat.repository.CardRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.User;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/cards")
public class CardController {

    @Autowired
    private CardRepository cardRepository;

    @PostMapping
    public ResponseEntity<?> createCards(@RequestBody List<Map<String, Object>> cardsData, @AuthenticationPrincipal User user) {
        try {
            List<Long> insertedIds = new ArrayList<>();
            for (Map<String, Object> cardData : cardsData) {
                Card card = new Card();
                String name = (String) cardData.get("name");
                if (name != null) {
                    name = name.replaceAll("\\s+", "");
                }
                card.setName(name);
                card.setOwner(user.getUsername());
                card.setCompany((String) cardData.get("company"));
                card.setDepartment((String) cardData.get("department"));
                card.setPosition((String) cardData.get("position"));
                card.setMobile((String) cardData.get("mobile"));
                
                Object workPhones = cardData.get("workPhones");
                if (workPhones instanceof List) {
                    card.setWorkPhones(workPhones.toString().replace("[", "[\"").replace("]", "\"]").replace(", ", "\", \""));
                } else if (workPhones != null) {
                    card.setWorkPhones(workPhones.toString());
                } else {
                    card.setWorkPhones("[]");
                }

                card.setAddress((String) cardData.get("address"));
                card.setEmail((String) cardData.get("email"));
                card.setIdNumber((String) cardData.get("idNumber"));
                card.setLicenseNumber((String) cardData.get("licenseNumber"));
                card.setIssueDate((String) cardData.get("issueDate"));
                card.setNotes((String) cardData.get("notes"));

                Card savedCard = cardRepository.save(card);
                insertedIds.add(savedCard.getId());
            }

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("insertedIds", insertedIds);
            return new ResponseEntity<>(response, HttpStatus.CREATED);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> response = new HashMap<>();
            response.put("error", "Internal Server Error");
            return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @GetMapping
    public ResponseEntity<?> getCards(@AuthenticationPrincipal User user) {
        try {
            List<Card> cards = cardRepository.findAllByOwnerOrderByCreatedAtDesc(user.getUsername());
            List<Map<String, Object>> response = cards.stream().map(card -> {
                Map<String, Object> map = new HashMap<>();
                map.put("id", card.getId());
                map.put("name", card.getName());
                map.put("company", card.getCompany());
                map.put("department", card.getDepartment());
                map.put("position", card.getPosition());
                map.put("mobile", card.getMobile());
                map.put("workPhones", card.getWorkPhones());
                map.put("address", card.getAddress());
                map.put("email", card.getEmail());
                map.put("idNumber", card.getIdNumber());
                map.put("licenseNumber", card.getLicenseNumber());
                map.put("issueDate", card.getIssueDate());
                map.put("notes", card.getNotes());
                map.put("savedAt", card.getCreatedAt());
                return map;
            }).collect(Collectors.toList());
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> response = new HashMap<>();
            response.put("error", "Internal Server Error");
            return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateCard(@PathVariable Long id, @RequestBody Map<String, Object> cardData, @AuthenticationPrincipal User user) {
        try {
            return cardRepository.findByIdAndOwner(id, user.getUsername()).map(card -> {
                String name = (String) cardData.get("name");
                if (name != null) {
                    name = name.replaceAll("\\s+", "");
                }
                card.setName(name);
                card.setCompany((String) cardData.get("company"));
                card.setDepartment((String) cardData.get("department"));
                card.setPosition((String) cardData.get("position"));
                card.setMobile((String) cardData.get("mobile"));

                Object workPhones = cardData.get("workPhones");
                if (workPhones instanceof List) {
                    card.setWorkPhones(workPhones.toString().replace("[", "[\"").replace("]", "\"]").replace(", ", "\", \""));
                } else if (workPhones != null) {
                    card.setWorkPhones(workPhones.toString());
                }

                card.setAddress((String) cardData.get("address"));
                card.setEmail((String) cardData.get("email"));
                card.setIdNumber((String) cardData.get("idNumber"));
                card.setLicenseNumber((String) cardData.get("licenseNumber"));
                card.setIssueDate((String) cardData.get("issueDate"));
                card.setNotes((String) cardData.get("notes"));

                cardRepository.save(card);
                
                Map<String, Object> response = new HashMap<>();
                response.put("success", true);
                return ResponseEntity.ok(response);
            }).orElseGet(() -> {
                Map<String, Object> response = new HashMap<>();
                response.put("error", "Card not found");
                return new ResponseEntity<>(response, HttpStatus.NOT_FOUND);
            });
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> response = new HashMap<>();
            response.put("error", "Internal Server Error");
            return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteCard(@PathVariable Long id, @AuthenticationPrincipal User user) {
        try {
            return cardRepository.findByIdAndOwner(id, user.getUsername()).map(card -> {
                cardRepository.delete(card);
                Map<String, Object> response = new HashMap<>();
                response.put("success", true);
                return ResponseEntity.ok(response);
            }).orElseGet(() -> {
                Map<String, Object> response = new HashMap<>();
                response.put("error", "Card not found");
                return new ResponseEntity<>(response, HttpStatus.NOT_FOUND);
            });
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> response = new HashMap<>();
            response.put("error", "Internal Server Error");
            return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
